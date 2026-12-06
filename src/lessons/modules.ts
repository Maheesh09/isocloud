/** Course modules (PLAN §3). Order and colour for navigation. */
import type { Category } from '../engine/kinds.ts';

export interface ModuleInfo {
  id: string;      // URL segment, matches Lesson.module
  number: string;  // "02"
  title: string;
  color: Category;
}

export const MODULES: ModuleInfo[] = [
  { id: 'cloud-basics', number: '00', title: 'Cloud basics', color: 'neutral' },
  { id: 'iam', number: '01', title: 'IAM', color: 'security' },
  { id: 'networking', number: '02', title: 'Networking', color: 'networking' },
  { id: 'compute', number: '03', title: 'Compute', color: 'compute' },
  { id: 'storage', number: '04', title: 'Storage', color: 'storage' },
  { id: 'databases', number: '05', title: 'Databases', color: 'database' },
  { id: 'containers', number: '06', title: 'Containers', color: 'management' },
  { id: 'serverless', number: '07', title: 'Serverless & events', color: 'integration' },
  { id: 'cicd', number: '08', title: 'CI/CD', color: 'compute' },
  { id: 'iac', number: '09', title: 'Infrastructure as Code', color: 'management' },
  { id: 'observability', number: '10', title: 'Observability', color: 'management' },
  { id: 'whole-systems', number: '11', title: 'Whole systems', color: 'neutral' },
];

export function moduleInfo(id: string): ModuleInfo | undefined {
  return MODULES.find((m) => m.id === id);
}
