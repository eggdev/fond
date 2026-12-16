import type { App } from '@repo/design-system/ui/agent-kit';
import {
  BookOpen,
  Calendar,
  Database,
  FolderOpen,
  Mail,
  MessageSquare,
  Users,
  Wallet,
} from 'lucide';

/** Sample tools an agent can reach, for the gallery, the tests and the journeys. */
const diary: App = { id: 'diary', name: 'Fernhill Diary', icon: Calendar, tone: 'blue' };

const agentApps: Readonly<globalThis.Record<string, App>> = {
  diary,
  records: { id: 'records', name: 'Patient records', icon: Database, tone: 'orange' },
  inbox: { id: 'inbox', name: 'Front desk inbox', icon: Mail, tone: 'green' },
  ledger: { id: 'ledger', name: 'Ledger', icon: Wallet, tone: 'pink' },
  payments: { id: 'payments', name: 'Clinic payments', icon: Wallet, tone: 'pink' },
  chat: { id: 'chat', name: 'Team chat', icon: MessageSquare, tone: 'blue' },
  rota: { id: 'rota', name: 'Staff rota', icon: Users, tone: 'violet' },
  files: { id: 'files', name: 'Shared files', icon: FolderOpen, tone: 'green' },
  handbook: { id: 'handbook', name: 'Clinic handbook', icon: BookOpen, tone: 'pink' },
};

/** The sample app with this id, or the diary. */
export const app = (id: string): App => agentApps[id] ?? diary;
