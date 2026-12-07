export interface CollabUser {
  name: string;
  color: string;
}

export interface RemoteSelection {
  blockId: string;
  anchorOffset: number;
  headOffset: number;
}

export interface RemotePeer {
  clientId: number;
  user: CollabUser;
  selection: RemoteSelection | null;
}
