"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/**
 * Generic WebSocket Job Data
 * Extend this interface for specific job types
 */
export interface BaseJob {
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress?: number;
  createdAt: number;
  channel?: string; // Which Redis channel this came from
  [key: string]: any; // Allow additional properties
}

/**
 * WebSocket Hook Options
 */
interface UseWebSocketOptions {
  /** Auto-reconnect on disconnect */
  autoReconnect?: boolean;
  /** Reconnect delay in ms */
  reconnectDelay?: number;
  /** Filter jobs by channel */
  channels?: string[];
}

/**
 * **EXPANDABLE WEBSOCKET HOOK**
 *
 * Supports multiple job types across different channels:
 * - job-updates (deal screening)
 * - file-upload (file upload progress)
 * - bulk-upload (bulk file uploads)
 * - pdf-extraction (PDF question extraction)
 *
 * @example
 * ```tsx
 * // For deal screening
 * const { jobs, subscribeToJob } = useWebSocket({ channels: ["job-updates"] });
 *
 * // For file uploads
 * const { jobs, subscribeToJob } = useWebSocket({ channels: ["file-upload"] });
 *
 * // For multiple types
 * const { jobs } = useWebSocket({ channels: ["job-updates", "file-upload"] });
 * ```
 */
export function useWebSocket<T extends BaseJob = BaseJob>(
  options: UseWebSocketOptions = {}
) {
  const {
    autoReconnect = true,
    reconnectDelay = 3000,
    channels = [],
  } = options;

  const [jobs, setJobs] = useState<Map<string, T>>(new Map());
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const pendingSubscriptions = useRef<Set<string>>(new Set());

  // Connect to WebSocket
  useEffect(() => {
    const connect = () => {
      console.log("🔌 Connecting to WebSocket...");
      const ws = new WebSocket(process.env.NEXT_PUBLIC_WEBSOCKET_URL!);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("✅ WebSocket connected");
        setIsConnected(true);

        // Resubscribe to pending jobs
        pendingSubscriptions.current.forEach((jobId) => {
          ws.send(JSON.stringify({ action: "subscribe", jobId }));
          console.log(`🔄 Resubscribed to job: ${jobId}`);
        });
        pendingSubscriptions.current.clear();
      };

      ws.onmessage = (e) => {
        try {
          const message = JSON.parse(e.data);
          console.log("📨 WebSocket message:", message);

          if (message.type === "connected") {
            console.log(`🆔 Client ID: ${message.clientId}`);
          } else if (message.jobId) {
            // Filter by channel if specified
            if (channels.length > 0 && message.channel) {
              if (!channels.includes(message.channel)) {
                console.log(
                  `⏭️ Ignoring message from channel: ${message.channel}`
                );
                return;
              }
            }

            // Update or add job
            console.log(
              `📊 Job ${message.jobId}: ${message.status || "update"} (${message.channel || "unknown"})`
            );

            setJobs((prev) => {
              const updated = new Map(prev);
              const existing = updated.get(message.jobId);

              updated.set(message.jobId, {
                ...existing,
                ...message,
                createdAt: existing?.createdAt || Date.now(),
              } as T);

              return updated;
            });
          }
        } catch (error) {
          console.error("❌ Error parsing WebSocket message:", error);
        }
      };

      ws.onerror = (error) => {
        console.error("❌ WebSocket error:", error);
        setIsConnected(false);
      };

      ws.onclose = () => {
        console.log("🔌 WebSocket disconnected");
        setIsConnected(false);

        if (autoReconnect) {
          console.log(`⏳ Reconnecting in ${reconnectDelay}ms...`);
          setTimeout(connect, reconnectDelay);
        }
      };
    };

    connect();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [autoReconnect, reconnectDelay]);

  /**
   * Subscribe to a specific job's updates
   */
  const subscribeToJob = useCallback((jobId: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: "subscribe", jobId }));
      console.log(`📤 Subscribed to job: ${jobId}`);
    } else {
      console.log(`⏳ Queueing subscription for job: ${jobId}`);
      pendingSubscriptions.current.add(jobId);
    }
  }, []);

  /**
   * Add a new job and subscribe to it
   */
  const addJob = useCallback(
    (job: T) => {
      console.log(`➕ Adding job: ${job.jobId}`);
      setJobs((prev) => new Map(prev).set(job.jobId, job));
      subscribeToJob(job.jobId);
    },
    [subscribeToJob]
  );

  /**
   * Remove a job from the list
   */
  const removeJob = useCallback((jobId: string) => {
    console.log(`➖ Removing job: ${jobId}`);
    setJobs((prev) => {
      const updated = new Map(prev);
      updated.delete(jobId);
      return updated;
    });
  }, []);

  /**
   * Clear all jobs
   */
  const clearJobs = useCallback(() => {
    console.log("🗑️ Clearing all jobs");
    setJobs(new Map());
  }, []);

  // Helper getters
  const activeJobs = Array.from(jobs.values()).filter(
    (job) => job.status === "queued" || job.status === "processing"
  );

  const completedJobs = Array.from(jobs.values()).filter(
    (job) => job.status === "completed" || job.status === "failed"
  );

  return {
    jobs,
    activeJobs,
    completedJobs,
    isConnected,
    subscribeToJob,
    addJob,
    removeJob,
    clearJobs,
  };
}
