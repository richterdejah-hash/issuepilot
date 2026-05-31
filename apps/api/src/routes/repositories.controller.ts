import { Body, Controller, Delete, Get, Inject, Param, Post, Put, Req } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "../modules/auth.service.js";
import { PrismaService } from "../modules/prisma.service.js";
import { RepositoryAccessService } from "../modules/repository-access.service.js";

@Controller()
export class RepositoriesController {
  constructor(
    @Inject(AuthService)
    private readonly auth: AuthService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(RepositoryAccessService)
    private readonly access: RepositoryAccessService
  ) {}

  @Get("/repositories")
  async repositories(@Req() request: Request) {
    const user = await this.auth.requireUser(request);
    const repositories = await this.access.listAccessibleRepositories(user.id);
    return repositories.map(toRepositoryDto);
  }

  @Get("/repositories/:id/dashboard")
  async dashboard(@Param("id") id: string, @Req() request: Request) {
    const user = await this.auth.requireUser(request);
    await this.access.requireRepositoryAccess(id, user.id);

    const [openIssues, openPullRequests, highPriorityIssues, staleIssues, recentIssues, recentPullRequests, pullRequests] =
      await Promise.all([
        this.prisma.client.issue.count({ where: { repoId: id, status: "OPEN" } }),
        this.prisma.client.pullRequest.count({ where: { repoId: id, status: "OPEN" } }),
        this.prisma.client.issue.findMany({
          where: { repoId: id, status: "OPEN", priority: { in: ["priority: critical", "priority: high"] } },
          orderBy: { updatedAt: "desc" },
          take: 10
        }),
        this.prisma.client.issue.findMany({
          where: {
            repoId: id,
            status: "OPEN",
            lastActivityAt: { lt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14) }
          },
          orderBy: { lastActivityAt: "asc" },
          take: 10
        }),
        this.prisma.client.issue.findMany({
          where: { repoId: id, authorUsername: { not: null } },
          orderBy: { updatedAt: "desc" },
          select: { authorUsername: true, authorAvatarUrl: true, updatedAt: true },
          take: 20
        }),
        this.prisma.client.pullRequest.findMany({
          where: { repoId: id, authorUsername: { not: null } },
          orderBy: { updatedAt: "desc" },
          select: { authorUsername: true, authorAvatarUrl: true, updatedAt: true },
          take: 20
        }),
        this.prisma.client.pullRequest.findMany({ where: { repoId: id } })
      ]);

    const merged = pullRequests.filter((pr) => pr.status === "MERGED").length;
    return {
      counts: {
        openIssues,
        openPullRequests,
        highPriorityIssues: highPriorityIssues.length,
        staleIssues: staleIssues.length
      },
      highPriorityIssues: highPriorityIssues.map(toIssueDto),
      staleIssues: staleIssues.map(toIssueDto),
      recentContributors: uniqueContributors([...recentIssues, ...recentPullRequests]),
      health: {
        unresolvedIssues: openIssues,
        longRunningIssues: staleIssues.length,
        pullRequestMergeRate: pullRequests.length === 0 ? 0 : Math.round((merged / pullRequests.length) * 100),
        averageIssueResponseHours: null,
        averagePullRequestReviewHours: null,
        monthlyActiveContributors: null
      }
    };
  }

  @Get("/repositories/:id/issues")
  async issues(@Param("id") id: string, @Req() request: Request) {
    const user = await this.auth.requireUser(request);
    await this.access.requireRepositoryAccess(id, user.id);
    const issues = await this.prisma.client.issue.findMany({
      where: { repoId: id },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      take: 100
    });
    return issues.map(toIssueDto);
  }

  @Get("/repositories/:id/pull-requests")
  async pullRequests(@Param("id") id: string, @Req() request: Request) {
    const user = await this.auth.requireUser(request);
    await this.access.requireRepositoryAccess(id, user.id);
    const pullRequests = await this.prisma.client.pullRequest.findMany({
      where: { repoId: id },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      take: 100
    });
    return pullRequests.map((pullRequest) => ({
      id: pullRequest.id,
      number: pullRequest.githubPrNumber,
      title: pullRequest.title,
      status: pullRequest.status,
      riskLevel: pullRequest.riskLevel,
      reviewSummary: pullRequest.reviewSummary,
      checkResults: pullRequest.checkResults,
      githubUrl: pullRequest.githubUrl,
      updatedAt: pullRequest.updatedAt
    }));
  }

  @Get("/repositories/:id/templates")
  async templates(@Param("id") id: string, @Req() request: Request) {
    const user = await this.auth.requireUser(request);
    await this.access.requireRepositoryAccess(id, user.id);
    return this.prisma.client.template.findMany({
      where: { repoId: id },
      orderBy: { templateName: "asc" }
    });
  }

  @Post("/repositories/:id/templates")
  async createTemplate(@Param("id") id: string, @Req() request: Request, @Body() body: TemplateInput) {
    const user = await this.auth.requireUser(request);
    await this.access.requireRepositoryAccess(id, user.id);
    return this.prisma.client.template.create({
      data: {
        repoId: id,
        createdByUserId: user.id,
        templateName: body.templateName,
        templateContent: body.templateContent,
        triggerType: body.triggerType
      }
    });
  }

  @Put("/repositories/:id/templates/:templateId")
  async updateTemplate(
    @Param("id") id: string,
    @Param("templateId") templateId: string,
    @Req() request: Request,
    @Body() body: TemplateInput
  ) {
    const user = await this.auth.requireUser(request);
    await this.access.requireRepositoryAccess(id, user.id);
    await this.prisma.client.template.updateMany({
      where: { id: templateId, repoId: id },
      data: {
        templateName: body.templateName,
        templateContent: body.templateContent,
        triggerType: body.triggerType
      }
    });
    return this.prisma.client.template.findFirstOrThrow({ where: { id: templateId, repoId: id } });
  }

  @Delete("/repositories/:id/templates/:templateId")
  async deleteTemplate(@Param("id") id: string, @Param("templateId") templateId: string, @Req() request: Request) {
    const user = await this.auth.requireUser(request);
    await this.access.requireRepositoryAccess(id, user.id);
    await this.prisma.client.template.deleteMany({ where: { id: templateId, repoId: id } });
    return { ok: true };
  }
}

function uniqueContributors(
  records: { authorUsername: string | null; authorAvatarUrl: string | null; updatedAt: Date }[]
) {
  const contributors = new Map<string, { username: string; avatarUrl: string | null; lastActivityAt: Date }>();

  for (const record of records.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())) {
    if (!record.authorUsername || contributors.has(record.authorUsername)) {
      continue;
    }

    contributors.set(record.authorUsername, {
      username: record.authorUsername,
      avatarUrl: record.authorAvatarUrl,
      lastActivityAt: record.updatedAt
    });
  }

  return [...contributors.values()].slice(0, 8);
}

interface TemplateInput {
  templateName: string;
  templateContent: string;
  triggerType: string;
}

function toRepositoryDto(repository: { id: string; owner: string; name: string; githubRepoId: bigint; installationId: bigint }) {
  return {
    id: repository.id,
    owner: repository.owner,
    name: repository.name,
    fullName: `${repository.owner}/${repository.name}`,
    githubRepoId: repository.githubRepoId.toString(),
    installationId: repository.installationId.toString()
  };
}

function toIssueDto(issue: {
  id: string;
  githubIssueNumber: number;
  title: string;
  category: string;
  priority: string;
  status: string;
  labels: string[];
  needsMoreInfo: boolean;
  duplicateNumbers: number[];
  githubUrl: string | null;
  updatedAt: Date;
}) {
  return {
    id: issue.id,
    number: issue.githubIssueNumber,
    title: issue.title,
    category: issue.category,
    priority: issue.priority,
    status: issue.status,
    labels: issue.labels,
    needsMoreInfo: issue.needsMoreInfo,
    duplicateNumbers: issue.duplicateNumbers,
    githubUrl: issue.githubUrl,
    updatedAt: issue.updatedAt
  };
}
