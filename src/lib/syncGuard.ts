// src/lib/syncGuard.ts

type SyncTask = () => Promise<any>;

class DatabaseSyncGuard {
  private isSyncing: boolean = false;
  
  // 🛡️ SQA MULTI-TAB FIX: Prevent network flooding across multiple browser tabs
  private acquireCrossTabLock(): boolean {
    if (typeof window === "undefined") return true;
    const lastSync = parseInt(localStorage.getItem("clinic_last_sync_time") || "0", 10);
    if (Date.now() - lastSync < 5000) return false; // Locked by another tab recently
    localStorage.setItem("clinic_last_sync_time", Date.now().toString());
    return true;
  }
  private queue: Array<{ taskId: string; resolve: (val: any) => void; reject: (err: any) => void; fn: () => Promise<any> }> = [];

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        console.log("[SyncGuard] Online status restored. Processing queued sync items...");
        this.processNextInQueue();
      });
      window.addEventListener("clinic_network_online", () => {
        this.processNextInQueue();
      });
    }
  }

  // १. इंटरनेट कनेक्शन तपासणे
  public isOnline(): boolean {
    return typeof navigator !== "undefined" ? navigator.onLine : true;
  }

  // २. रांगेनुसार सुरक्षित सिंक चालवणे (Queue-Backed Locking Mechanism with Offline Resilience)
  public async runSafeSync<T>(taskId: string, syncFunction: () => Promise<T>): Promise<T | null> {
    if (!this.isOnline()) {
      console.warn(`[SyncGuard] ऑफलाइन मोड: '${taskId}' टास्क सुरक्षितपणे रांगेत ठेवत आहे.`);
      return new Promise((resolve, reject) => {
        this.queue.push({ taskId, resolve, reject, fn: syncFunction });
      });
    }

    if (this.isSyncing) {
      return new Promise((resolve, reject) => {
        this.queue.push({ taskId, resolve, reject, fn: syncFunction });
      });
    }

    this.isSyncing = true;
    try {
      const result = await syncFunction();
      return result;
    } catch (error) {
      console.error(`[SyncGuard] त्रुटी (${taskId}):`, error);
      return null;
    } finally {
      this.isSyncing = false;
      this.processNextInQueue();
    }
  }

  private async processNextInQueue() {
    if (!this.acquireCrossTabLock()) return; // 🛡️ Abort if another tab is already syncing

    if (this.queue.length === 0) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("clinic_sync_queue_cleared"));
      }
      return;
    }
    
    if (this.isSyncing || !this.isOnline()) return;
    const nextItem = this.queue.shift();
    if (!nextItem) return;

    this.isSyncing = true;
    try {
      const res = await nextItem.fn();
      nextItem.resolve(res);
    } catch (err) {
      console.error(`[SyncGuard] Task ${nextItem.taskId} error during retry:`, err);
      nextItem.reject(err);
    } finally {
      this.isSyncing = false;
      this.processNextInQueue();
    }
  }

  public getStatus() {
    return {
      isOnline: this.isOnline(),
      isSyncing: this.isSyncing,
      pendingCount: this.queue.length,
    };
  }
}

export const syncGuard = new DatabaseSyncGuard();