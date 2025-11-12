export interface IUserMapping {
  userId: string;
  mxid: string;
  displayName?: string;
}

export interface IReport {
  id: string;
  roomId: string;
  eventId?: string;
  reporterId: string;
  reason: string;
  createdAt: string;
  status: "open" | "closed";
}

export interface IBlock {
  id: string;
  blockerId: string;
  blockedId: string;
  createdAt: string;
  expiresAt?: string;
}

export interface IStorage {
  upsertUserMapping(m: IUserMapping): Promise<void>;
  getUserMapping(userId: string): Promise<IUserMapping | undefined>;

  saveReport(r: IReport): Promise<void>;
  listReports(): Promise<IReport[]>;

  saveBlock(b: IBlock): Promise<void>;
  isBlocked(blockerId: string, blockedId: string): Promise<boolean>;
}
