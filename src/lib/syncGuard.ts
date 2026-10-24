// src/lib/syncGuard.ts

type SyncTask = () => Promise<any>;

class DatabaseSyncGuard {
  private isSyncing: boolean = false;
  private pendingQueue: { id: string; task: SyncTask }[] = [];

  // १. इंटरनेट कनेक्शन तपासणे
  public isOnline(): boolean {
    return typeof navigator !== "undefined" ? navigator.onLine : true;
  }

  // २. सुरक्षित सिंक चालवणे (Locking Mechanism)
  public async runSafeSync<T>(taskId: string, syncFunction: () => Promise<T>): Promise<T | null> {
    if (!this.isOnline()) {
      console.warn(`[SyncGuard] इंटरनेट बंद आहे: '${taskId}' टास्क सध्या थांबवला आहे.`);
      return null;
    }

    if (this.isSyncing) {
      console.log(`[SyncGuard] सिंक आधीच चालू आहे. '${taskId}' टास्क लॉक केला आहे.`);
      return null;
    }

    try {
      this.isSyncing = true;
      console.log(`[SyncGuard] सुरक्षित सिंक सुरू: ${taskId}`);
      const result = await syncFunction();
      console.log(`[SyncGuard] सिंक यशस्वी पूर्ण: ${taskId}`);
      return result;
    } catch (error) {
      console.error(`[SyncGuard] सिंक करताना त्रुटी आली (${taskId}):`, error);
      return null;
    } finally {
      this.isSyncing = false;
    }
  }

  // ३. सिंकचे सद्यस्थिती स्टेटस मिळवणे
  public getStatus() {
    return {
      isOnline: this.isOnline(),
      isSyncing: this.isSyncing,
      pendingCount: this.pendingQueue.length,
    };
  }
}

export const syncGuard = new DatabaseSyncGuard();