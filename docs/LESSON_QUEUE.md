# Lesson queue

The automated lesson run (see `docs/AUTOMATION.md`) writes **one lesson per run**, taking the
**first unchecked item in "Ready"**. Edit this file to choose what gets written next: reorder lines,
add topics, or delete ones you don't want.

Rules for items:

- Format: `- [ ] <module>/<slug>: <title>. Covers: <what the lesson must teach>`
- `<module>` must be a module id from `src/lessons/modules.ts`.
- Only put a topic in **Ready** if the engine can already draw every AWS service it needs
  (the `NodeKind` list in `src/engine/types.ts`). Topics that need new node kinds go in **Blocked**.
- The run ticks the box (`[x]`) in its own pull request, so a topic counts as done once that PR is merged.
- The run skips a topic if the lesson already exists or an open pull request already covers it.

## Ready

- [x] storage/s3-access-control: Who can read your bucket? Covers: private by default, bucket policies vs IAM policies, Block Public Access, a bucket made public by mistake and fixed
- [x] networking/vpc-flow-logs: See every connection with VPC Flow Logs. Covers: what a flow log records, ACCEPT and REJECT records, sending logs to CloudWatch Logs or S3, using a REJECT record to find which rule blocked traffic
- [ ] iam/cross-account-roles: Working across AWS accounts. Covers: why teams use several accounts, a role in another account, trust policy naming the other account, AssumeRole and temporary credentials, both sides must allow
- [ ] serverless/lambda-in-a-vpc: Lambda inside your VPC. Covers: reaching a private RDS database, subnets and security groups for the function, losing internet access, NAT gateway or VPC endpoint to get it back
- [ ] whole-systems/three-tier-web-app: A classic three-tier web app. Covers: public subnets for the load balancer, private subnets for app servers and the database, two Availability Zones, security groups chained tier to tier, the full request path
- [ ] databases/dynamodb-streams: React to changes with DynamoDB Streams. Covers: what a stream records, stream view types, a Lambda function triggered by new items, ordering per item, 24-hour retention, a failing record blocking the shard and how to handle it
- [ ] compute/spot-instances: Spot Instances: cheap, but they can be taken back. Covers: On-Demand vs Spot, the two-minute interruption notice, which workloads fit, mixing Spot and On-Demand in an Auto Scaling group
- [ ] networking/interface-endpoints: Private access with interface endpoints. Covers: interface endpoints vs gateway endpoints, an endpoint network interface in your subnet, private DNS, security groups on the endpoint, no NAT gateway needed
- [ ] storage/s3-replication: Copy your data to another Region with S3 replication. Covers: Cross-Region Replication, versioning required on both buckets, an IAM role for replication, existing objects not copied automatically, delete markers
- [ ] serverless/s3-event-triggers: Run code when a file lands in S3. Covers: S3 event notifications, Lambda as a target, the event payload, a resource-based policy letting S3 invoke the function, the recursive-trigger trap
- [ ] whole-systems/surviving-an-az-failure: When a whole Availability Zone goes down. Covers: the three-tier app losing one zone, load balancer health checks, Auto Scaling replacing capacity, RDS Multi-AZ failover, what keeps serving and what doesn't
- [ ] databases/dynamodb-global-tables: DynamoDB global tables. Covers: replicas in several Regions, reads and writes in every Region, asynchronous replication, conflict handling with last writer wins, a Region outage
- [ ] compute/user-data-bootstrapping: Setting up a server as it boots. Covers: user data scripts, running once at first boot, baking an AMI vs configuring at boot, a script that fails and how to find out why
- [ ] serverless/eventbridge-scheduler: Run jobs on a schedule with EventBridge Scheduler. Covers: one-time and recurring schedules, cron and rate expressions, time zones, a target Lambda function, retries and a dead-letter queue

## Blocked (need new node kinds in the engine first)

These need someone to add the AWS service as a new node kind (engine code, done by hand, not by
the automated run). Move a topic to **Ready** once its kinds exist.

- [ ] containers/ecr-images: Storing container images in Amazon ECR. Needs: `ecr`
- [ ] containers/ecs-fargate: Running containers with ECS on Fargate. Needs: `ecr`, `ecs` (service, task)
- [ ] serverless/api-gateway: API Gateway in front of Lambda. Needs: `apigateway`
- [ ] cicd/push-to-deploy: From git push to deployed with CodePipeline. Needs: `codepipeline`, `codebuild`
- [ ] cicd/deployment-strategies: Rolling, blue/green and canary deployments. Needs: `codedeploy`
- [ ] iac/cloudformation-stacks: Infrastructure as code with CloudFormation stacks. Needs: `cloudformation`
- [ ] iac/drift-detection: When someone changes it by hand: drift detection. Needs: `cloudformation`
- [ ] observability/xray-tracing: Following one request with X-Ray. Needs: `xray`

## Done

Ticked items move here when you tidy the file (optional; the run reads only **Ready**).
