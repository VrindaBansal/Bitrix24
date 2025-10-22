"use client";

import React from "react";
import { Progress } from "@/components/ui/progress";
import { FileText, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { useWebSocket, type BaseJob } from "@/hooks/use-websocket";

interface FileUploadJob extends BaseJob {
  fileName: string;
  fileSize?: number;
  message?: string;
}

export function FileUploadProgress() {
  const { jobs, activeJobs, completedJobs, isConnected } =
    useWebSocket<FileUploadJob>({
      channels: ["file-upload"], // Only listen to file-upload channel
    });

  const getStatusIcon = (status: FileUploadJob["status"]) => {
    switch (status) {
      case "queued":
      case "processing":
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case "completed":
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-500" />;
    }
  };

  return (
    <div className="rounded-lg border p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">File Upload Progress</h3>
        <div
          className={`h-3 w-3 rounded-full ${isConnected ? "bg-green-500" : "bg-red-500"}`}
          title={isConnected ? "Connected" : "Disconnected"}
        />
      </div>

      {jobs.size === 0 ? (
        <p className="text-sm text-muted-foreground">No active uploads</p>
      ) : (
        <div className="space-y-4">
          {activeJobs.map((job) => (
            <div key={job.jobId} className="rounded-lg border p-3">
              <div className="flex items-center gap-3">
                {getStatusIcon(job.status)}
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{job.fileName}</span>
                    <span className="text-xs text-muted-foreground">
                      {job.progress || 0}%
                    </span>
                  </div>
                  {job.progress !== undefined && (
                    <Progress value={job.progress} className="mt-2 h-2" />
                  )}
                  {job.message && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {job.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}

          {completedJobs.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-medium">
                Completed ({completedJobs.length})
              </h4>
              {completedJobs.slice(0, 3).map((job) => (
                <div
                  key={job.jobId}
                  className="flex items-center gap-2 rounded border p-2 text-sm"
                >
                  {getStatusIcon(job.status)}
                  <span className="flex-1 truncate">{job.fileName}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(job.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
