// src/lib/syncGuard.ts

type SyncTask = () => Promise<any>;

const CURRENT_TAB_ID = `tab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

class DatabaseSyncGuard {
  private isSyncing: boolean = false;
  
  // 🛡️ SQA MULTI-TAB FIX: स्वतःच्या टॅबला कधीही ब्लॉक न करणे आणि दुसऱ्या टॅबचा लॉक असल्यास retry करणे
  private acquireCrossTabLock(): boolean {
    if (typeof window === "undefined") return true;
    try {
      const lastSync = parseInt(localStorage.getItem("clinic_last_sync_time") || "0", 10);
      const lastTab = localStorage.getItem("clinic_last_sync_tab") || "";
      if (lastTab && lastTab !== CURRENT_TAB_ID && Date.now() - lastSync < 2500) {
        return false;
      }
      localStorage.setItem("clinic_last_sync_time", Date.now().toString());
      localStorage.setItem("clinic_last_sync_tab", CURRENT_TAB_ID);
    } catch {}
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
    if (this.queue.length === 0) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("clinic_sync_queue_cleared"));
      }
      return;
    }
    
    if (this.isSyncing || !this.isOnline()) return;

    if (!this.acquireCrossTabLock()) {
      setTimeout(() => this.processNextInQueue(), 800);
      return;
    }

    const nextItem = this.queue.shift();
    if (!nextItem) return;

    this.isSyncing = true;
    try {
      const res = await nextItem.fn();
      nextItem.resolve(res);
    } catch (err) {
      console.error(`[SyncGuard] Task ${nextItem.taskId} error during retry:`, err);
      nextItem.resolve(null);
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