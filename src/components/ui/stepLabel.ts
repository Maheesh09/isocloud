/**
 * Short step name for the timeline and the Next button, from the step id:
 * "route-table" → "Route table", "igw" → "IGW", "public-ip" → "Public IP".
 */
const ACRONYMS = new Set([
  'alb', 'api', 'asg', 'az', 'cdk', 'cidr', 'dns', 'ebs', 'ec2', 'ecr', 'ecs', 'efs', 'eks',
  'http', 'https', 'iam', 'igw', 'ip', 'nacl', 'nat', 'rds', 's3', 'sg', 'sns', 'sqs', 'vpc',
]);

export function stepLabel(id: string): string {
  const words = id.split('-').filter(Boolean);
  return words
    .map((w, i) => {
      if (ACRONYMS.has(w.toLowerCase())) return w.toUpperCase();
      return i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    })
    .join(' ');
}
