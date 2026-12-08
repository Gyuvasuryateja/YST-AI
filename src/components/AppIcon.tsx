import {
  ArrowRight,
  BarChart3,
  BookOpenText,
  Box,
  Brain,
  Check,
  CheckSquare,
  CloudCheck,
  Database,
  FileText,
  FolderCog,
  FolderKanban,
  GitBranch,
  ListFilter,
  MessageSquare,
  Network,
  Plus,
  Puzzle,
  ScanText,
  Search,
  SearchCheck,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';

interface AppIconProps {
  name: string;
  className?: string;
}

export function AppIcon({ name, className = 'w-4 h-4' }: AppIconProps) {
  switch (name) {
    case 'deployed_code':
      return <Box className={className} aria-hidden="true" />;
    case 'manage_search':
      return <SearchCheck className={className} aria-hidden="true" />;
    case 'folder_managed':
      return <FolderKanban className={className} aria-hidden="true" />;
    case 'account_tree':
      return <GitBranch className={className} aria-hidden="true" />;
    case 'fact_check':
      return <CheckSquare className={className} aria-hidden="true" />;
    case 'extension':
      return <Puzzle className={className} aria-hidden="true" />;
    case 'auto_awesome':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'search':
      return <Search className={className} aria-hidden="true" />;
    case 'arrow_forward':
      return <ArrowRight className={className} aria-hidden="true" />;
    case 'close':
      return <X className={className} aria-hidden="true" />;
    case 'hub':
      return <Network className={className} aria-hidden="true" />;
    case 'neurology':
      return <Brain className={className} aria-hidden="true" />;
    case 'add':
      return <Plus className={className} aria-hidden="true" />;
    case 'cloud_done':
      return <CloudCheck className={className} aria-hidden="true" />;
    case 'article':
      return <FileText className={className} aria-hidden="true" />;
    case 'database':
      return <Database className={className} aria-hidden="true" />;
    case 'document_scanner':
      return <ScanText className={className} aria-hidden="true" />;
    case 'low_priority':
      return <ListFilter className={className} aria-hidden="true" />;
    case 'verified_user':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'forum':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'analytics':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'folder_shared':
      return <FolderCog className={className} aria-hidden="true" />;
    case 'policy':
      return <ShieldAlert className={className} aria-hidden="true" />;
    case 'check':
      return <Check className={className} aria-hidden="true" />;
    case 'book':
      return <BookOpenText className={className} aria-hidden="true" />;
    default:
      return <Box className={className} aria-hidden="true" />;
  }
}
