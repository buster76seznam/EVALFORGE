-- CreateTable: WorkspaceSetting
CREATE TABLE "WorkspaceSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL DEFAULT 'EvalForge',
    "theme" TEXT NOT NULL DEFAULT 'system',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable: Dataset
CREATE TABLE "Dataset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable: DatasetSample
CREATE TABLE "DatasetSample" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "datasetId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "expectedAnswer" TEXT NOT NULL,
    "actualAnswer" TEXT NOT NULL,
    "modelName" TEXT NOT NULL,
    "metadata" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DatasetSample_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset" ("id") ON DELETE CASCADE ON UPDATE RESTRICT
);

-- CreateTable: EvaluationRun
CREATE TABLE "EvaluationRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "datasetId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "configuration" TEXT NOT NULL,
    "aggregateMetrics" TEXT NOT NULL,
    "sampleCount" INTEGER NOT NULL DEFAULT 0,
    "passedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvaluationRun_datasetId_fkey" FOREIGN KEY ("datasetId") REFERENCES "Dataset" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- CreateTable: EvaluationResult
CREATE TABLE "EvaluationResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "runId" TEXT NOT NULL,
    "sampleId" TEXT NOT NULL,
    "metricScores" TEXT NOT NULL,
    "overallScore" REAL NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "failureReasons" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvaluationResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "EvaluationRun" ("id") ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT "EvaluationResult_sampleId_fkey" FOREIGN KEY ("sampleId") REFERENCES "DatasetSample" ("id") ON DELETE CASCADE ON UPDATE RESTRICT
);

-- Indexes
CREATE INDEX "Dataset_name_idx" ON "Dataset"("name");
CREATE INDEX "Dataset_category_idx" ON "Dataset"("category");
CREATE INDEX "DatasetSample_datasetId_idx" ON "DatasetSample"("datasetId");
CREATE INDEX "DatasetSample_externalId_idx" ON "DatasetSample"("externalId");
CREATE INDEX "EvaluationRun_datasetId_idx" ON "EvaluationRun"("datasetId");
CREATE INDEX "EvaluationRun_status_idx" ON "EvaluationRun"("status");
CREATE INDEX "EvaluationRun_createdAt_idx" ON "EvaluationRun"("createdAt");
CREATE INDEX "EvaluationResult_runId_idx" ON "EvaluationResult"("runId");
CREATE INDEX "EvaluationResult_sampleId_idx" ON "EvaluationResult"("sampleId");
CREATE INDEX "EvaluationResult_passed_idx" ON "EvaluationResult"("passed");
