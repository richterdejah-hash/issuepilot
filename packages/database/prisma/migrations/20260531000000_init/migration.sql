CREATE TYPE "UserRole" AS ENUM ('OWNER', 'MAINTAINER', 'CONTRIBUTOR');
CREATE TYPE "IssueStatus" AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE "PullRequestStatus" AS ENUM ('OPEN', 'CLOSED', 'MERGED');
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

CREATE TABLE "users" (
  "id" TEXT NOT NULL,
  "githubId" TEXT NOT NULL,
  "username" TEXT NOT NULL,
  "avatarUrl" TEXT,
  "role" "UserRole" NOT NULL DEFAULT 'MAINTAINER',
  "githubAccessToken" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "repositories" (
  "id" TEXT NOT NULL,
  "owner" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "githubRepoId" BIGINT NOT NULL,
  "installationId" BIGINT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "repositories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "issues" (
  "id" TEXT NOT NULL,
  "repoId" TEXT NOT NULL,
  "githubIssueNumber" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT,
  "authorUsername" TEXT,
  "authorAvatarUrl" TEXT,
  "category" TEXT NOT NULL,
  "priority" TEXT NOT NULL,
  "status" "IssueStatus" NOT NULL DEFAULT 'OPEN',
  "labels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "needsMoreInfo" BOOLEAN NOT NULL DEFAULT false,
  "duplicateNumbers" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  "githubUrl" TEXT,
  "lastActivityAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "issues_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "pull_requests" (
  "id" TEXT NOT NULL,
  "repoId" TEXT NOT NULL,
  "githubPrNumber" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT,
  "authorUsername" TEXT,
  "authorAvatarUrl" TEXT,
  "status" "PullRequestStatus" NOT NULL DEFAULT 'OPEN',
  "riskLevel" "RiskLevel" NOT NULL DEFAULT 'LOW',
  "reviewSummary" TEXT,
  "checkResults" JSONB,
  "githubUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "pull_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "templates" (
  "id" TEXT NOT NULL,
  "repoId" TEXT NOT NULL,
  "createdByUserId" TEXT,
  "templateName" TEXT NOT NULL,
  "templateContent" TEXT NOT NULL,
  "triggerType" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "repo_configs" (
  "id" TEXT NOT NULL,
  "repoId" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "content" TEXT,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "repo_configs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "webhook_events" (
  "id" TEXT NOT NULL,
  "repoId" TEXT,
  "deliveryId" TEXT NOT NULL,
  "eventName" TEXT NOT NULL,
  "action" TEXT,
  "payload" JSONB NOT NULL,
  "processedAt" TIMESTAMP(3),
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_githubId_key" ON "users"("githubId");
CREATE UNIQUE INDEX "repositories_githubRepoId_key" ON "repositories"("githubRepoId");
CREATE UNIQUE INDEX "repositories_owner_name_key" ON "repositories"("owner", "name");
CREATE UNIQUE INDEX "issues_repoId_githubIssueNumber_key" ON "issues"("repoId", "githubIssueNumber");
CREATE UNIQUE INDEX "pull_requests_repoId_githubPrNumber_key" ON "pull_requests"("repoId", "githubPrNumber");
CREATE UNIQUE INDEX "templates_repoId_templateName_key" ON "templates"("repoId", "templateName");
CREATE UNIQUE INDEX "repo_configs_repoId_key" ON "repo_configs"("repoId");
CREATE UNIQUE INDEX "webhook_events_deliveryId_key" ON "webhook_events"("deliveryId");

ALTER TABLE "issues"
  ADD CONSTRAINT "issues_repoId_fkey"
  FOREIGN KEY ("repoId") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pull_requests"
  ADD CONSTRAINT "pull_requests_repoId_fkey"
  FOREIGN KEY ("repoId") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "templates"
  ADD CONSTRAINT "templates_repoId_fkey"
  FOREIGN KEY ("repoId") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "templates"
  ADD CONSTRAINT "templates_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "repo_configs"
  ADD CONSTRAINT "repo_configs_repoId_fkey"
  FOREIGN KEY ("repoId") REFERENCES "repositories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "webhook_events"
  ADD CONSTRAINT "webhook_events_repoId_fkey"
  FOREIGN KEY ("repoId") REFERENCES "repositories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
