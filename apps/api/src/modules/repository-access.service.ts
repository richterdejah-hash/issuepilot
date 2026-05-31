import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { GitHubIntegrationService } from "./github-integration.service.js";
import { PrismaService } from "./prisma.service.js";

@Injectable()
export class RepositoryAccessService {
  constructor(
    @Inject(GitHubIntegrationService)
    private readonly github: GitHubIntegrationService,
    @Inject(PrismaService)
    private readonly prisma: PrismaService
  ) {}

  async listAccessibleRepositories(userId: string) {
    const user = await this.prisma.client.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken) {
      return [];
    }

    const repositories = await this.prisma.client.repository.findMany({
      orderBy: [{ owner: "asc" }, { name: "asc" }]
    });
    const accessible = [];

    for (const repository of repositories) {
      const allowed = await this.github.userCanMaintainRepository(
        user.githubAccessToken,
        { owner: repository.owner, repo: repository.name },
        user.username
      );
      if (allowed) {
        accessible.push(repository);
      }
    }

    return accessible;
  }

  async requireRepositoryAccess(repoId: string, userId: string) {
    const repository = await this.prisma.client.repository.findUnique({ where: { id: repoId } });
    if (!repository) {
      throw new NotFoundException("Repository not found.");
    }

    const user = await this.prisma.client.user.findUnique({ where: { id: userId } });
    if (!user?.githubAccessToken) {
      throw new ForbiddenException("GitHub access token is required.");
    }

    const allowed = await this.github.userCanMaintainRepository(
      user.githubAccessToken,
      { owner: repository.owner, repo: repository.name },
      user.username
    );

    if (!allowed) {
      throw new ForbiddenException("You do not have maintainer access to this repository.");
    }

    return repository;
  }
}
