/**
 * Per-kind drawing metadata. Generic: applies to every lesson.
 * `category` picks the colour family (tokens: --cat-<category>-top/left/right).
 * `tag` is the short text drawn on a block's top face (our own text, not AWS logos).
 * Plates have no category; they are styled by kind.
 */
import type { NodeKind } from './types.ts';

export type Category =
  | 'compute'
  | 'networking'
  | 'storage'
  | 'database'
  | 'security'
  | 'integration'
  | 'management'
  | 'neutral';

export interface KindMeta {
  category: Category | null; // null = plate
  tag: string;
}

export const KIND_META: Record<NodeKind, KindMeta> = {
  user: { category: 'neutral', tag: 'USER' },
  internet: { category: 'neutral', tag: 'NET' },

  region: { category: null, tag: 'REGION' },
  az: { category: null, tag: 'AZ' },
  vpc: { category: null, tag: 'VPC' },
  subnet: { category: null, tag: 'SUBNET' },

  igw: { category: 'networking', tag: 'IGW' },
  natgw: { category: 'networking', tag: 'NAT' },
  'route-table': { category: 'networking', tag: 'RT' },
  sg: { category: 'security', tag: 'SG' },
  nacl: { category: 'security', tag: 'NACL' },
  route53: { category: 'networking', tag: 'R53' },
  dns: { category: 'neutral', tag: 'DNS' },
  endpoint: { category: 'networking', tag: 'VPCE' },
  peering: { category: 'networking', tag: 'PCX' },
  'iam-user': { category: 'security', tag: 'USER' },
  'iam-group': { category: 'security', tag: 'GROUP' },
  'iam-role': { category: 'security', tag: 'ROLE' },
  'iam-policy': { category: 'security', tag: 'POLICY' },

  ec2: { category: 'compute', tag: 'EC2' },
  alb: { category: 'compute', tag: 'ALB' },
  asg: { category: 'compute', tag: 'ASG' },
  lambda: { category: 'compute', tag: 'λ' },

  s3: { category: 'storage', tag: 'S3' },
  ebs: { category: 'storage', tag: 'EBS' },
  rds: { category: 'database', tag: 'RDS' },
  dynamodb: { category: 'database', tag: 'DDB' },

  sqs: { category: 'integration', tag: 'SQS' },
  sns: { category: 'integration', tag: 'SNS' },
  eventbridge: { category: 'integration', tag: 'EB' },
  cloudwatch: { category: 'management', tag: 'CW' },
};
