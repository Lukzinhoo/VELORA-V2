export interface AuthUser {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  emailVerified: Date | null;
}

export interface CreatedSession {
  id: string;
  token: string;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  id: string;
  userId: string;
  expiresAt: Date;
  user: AuthUser;
}

export interface AuthResult {
  user: AuthUser;
  session: CreatedSession;
}