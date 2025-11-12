import { IStorage, IUserMapping, IReport, IBlock } from "./Storage.js";

export class StorageMemory implements IStorage {
  private users = new Map<string, IUserMapping>();
  private reports: IReport[] = [];
  private blocks: IBlock[] = [];

  async upsertUserMapping(m: IUserMapping): Promise<void> {
    this.users.set(m.userId, m);
  }
  async getUserMapping(userId: string): Promise<IUserMapping | undefined> {
    return this.users.get(userId);
  }

  async saveReport(r: IReport): Promise<void> {
    this.reports.push(r);
  }
  async listReports(): Promise<IReport[]> {
    return this.reports.slice().reverse();
  }

  async saveBlock(b: IBlock): Promise<void> {
    this.blocks.push(b);
  }
  async isBlocked(blockerId: string, blockedId: string): Promise<boolean> {
    return this.blocks.some((b) => b.blockerId === blockerId && b.blockedId === blockedId);
  }
}
