import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../common/prisma.service'

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService
  ) {}

  async onModuleInit() {
    await this.seed()
  }

  async seed() {
    if (this.config.get('NODE_ENV') !== 'development') {
      return
    }

    this.logger.log('Seeding development data...')

    const orgId = await this.seedOrganization()
    const departments = await this.seedDepartments(orgId)
    const adminUserId = await this.seedAdminUser(orgId)

    await this.seedDepartmentTemplates(orgId, departments, adminUserId)
    await this.seedPromptTemplates()

    this.logger.log('Seeding complete')
  }

  private async seedOrganization(): Promise<string> {
    const existing = await this.prisma.organization.findFirst({ where: { slug: 'demo-org' } })
    if (existing) return existing.id

    const org = await this.prisma.organization.create({
      data: {
        name: 'Demo Organization',
        slug: 'demo-org',
        settings: {},
      },
    })
    return org.id
  }

  private async seedAdminUser(orgId: string): Promise<string> {
    const existing = await this.prisma.user.findFirst({ where: { email: 'admin@demo.com' } })
    if (existing) return existing.id

    const user = await this.prisma.user.create({
      data: {
        organizationId: orgId,
        email: 'admin@demo.com',
        name: 'Admin User',
        role: 'admin',
        passwordHash: '$2a$10$dummyhashfordemopurposes1234567890abcdef',
      },
    })
    this.logger.log('Seeded admin user: admin@demo.com')
    return user.id
  }

  private async seedDepartments(orgId: string): Promise<Record<string, string>> {
    const deptCodes = ['HR', 'FINANCE', 'PROCUREMENT']
    const deptNames: Record<string, string> = {
      HR: 'Human Resources',
      FINANCE: 'Finance',
      PROCUREMENT: 'Procurement',
    }
    const result: Record<string, string> = {}

    for (const code of deptCodes) {
      const existing = await this.prisma.department.findFirst({
        where: { organizationId: orgId, code },
      })
      if (existing) {
        result[code] = existing.id
      } else {
        const dept = await this.prisma.department.create({
          data: {
            organizationId: orgId,
            name: deptNames[code],
            code,
          },
        })
        result[code] = dept.id
      }
    }

    return result
  }

  private async seedAdminUser(orgId: string): Promise<string> {
    const existing = await this.prisma.user.findFirst({
      where: { email: 'admin@demo.com' },
    })
    if (existing) return existing.id

    const user = await this.prisma.user.create({
      data: {
        organizationId: orgId,
        email: 'admin@demo.com',
        name: 'Seed Admin',
        role: 'admin',
      },
    })
    return user.id
  }

  private async seedDepartmentTemplates(
    orgId: string,
    departments: Record<string, string>,
    adminUserId: string
  ): Promise<void> {
    const templates = [
      {
        name: 'Leave Request',
        department: 'HR',
        spec: {
          id: 'hr-leave-request-v1',
          name: 'Leave Request',
          description: 'Employee leave request with policy validation and manager approval',
          department: 'HR',
          version: 1,
          steps: [
            { key: 'validate_policy', capability: 'policy_validation', input_mapping: { request_type: 'leave_request', request_data: '$.context.leave_request', department: 'HR' }, on_success: 'recommend_decision' },
            { key: 'recommend_decision', capability: 'approval_recommendation', input_mapping: { request_type: 'leave_request', request_data: '$.context.leave_request' }, requires_human_approval: true, approver_role: 'manager', on_success: 'notify_approved', on_failure: 'notify_rejected' },
            { key: 'notify_approved', capability: 'notification_send', input_mapping: { recipient_id: '$.context.submitter_id', template: 'leave_approved' } },
            { key: 'notify_rejected', capability: 'notification_send', input_mapping: { recipient_id: '$.context.submitter_id', template: 'leave_rejected' } },
          ],
        },
      },
      {
        name: 'Expense Reimbursement',
        department: 'FINANCE',
        spec: {
          id: 'finance-expense-reimbursement-v1',
          name: 'Expense Reimbursement',
          description: 'Employee expense claim with receipt analysis, policy check, and finance approval',
          department: 'FINANCE',
          version: 1,
          steps: [
            { key: 'analyze_documents', capability: 'document_analysis', input_mapping: { documents: '$.context.receipts', extraction_type: 'expense_receipt' }, on_success: 'validate_policy' },
            { key: 'validate_policy', capability: 'policy_validation', input_mapping: { request_type: 'expense_claim', request_data: '$.context.expense_claim', department: 'FINANCE' }, on_success: 'compliance_check' },
            { key: 'compliance_check', capability: 'compliance_check', input_mapping: { expense_data: '$.context.expense_claim' }, on_success: 'recommend_approval' },
            { key: 'recommend_approval', capability: 'approval_recommendation', input_mapping: { request_type: 'expense_claim', request_data: '$.context.expense_claim' }, requires_human_approval: true, approver_role: 'finance_manager', on_success: 'notify_approved', on_failure: 'notify_rejected' },
            { key: 'notify_approved', capability: 'notification_send', input_mapping: { recipient_id: '$.context.submitter_id', template: 'expense_approved' } },
            { key: 'notify_rejected', capability: 'notification_send', input_mapping: { recipient_id: '$.context.submitter_id', template: 'expense_rejected' } },
          ],
        },
      },
      {
        name: 'Vendor Onboarding',
        department: 'PROCUREMENT',
        spec: {
          id: 'procurement-vendor-onboarding-v1',
          name: 'Vendor Onboarding',
          description: 'New vendor registration with compliance check and multi-level approval',
          department: 'PROCUREMENT',
          version: 1,
          steps: [
            { key: 'analyze_vendor_docs', capability: 'document_analysis', input_mapping: { documents: '$.context.vendor_documents', extraction_type: 'vendor_registration' }, on_success: 'compliance_check' },
            { key: 'compliance_check', capability: 'compliance_check', input_mapping: { vendor_data: '$.context.vendor_info' }, on_success: 'validate_policy' },
            { key: 'validate_policy', capability: 'policy_validation', input_mapping: { request_type: 'vendor_onboarding', request_data: '$.context.vendor_info' }, on_success: 'recommend_approval' },
            { key: 'recommend_approval', capability: 'approval_recommendation', input_mapping: { request_type: 'vendor_onboarding', request_data: '$.context.vendor_info' }, requires_human_approval: true, approver_role: 'procurement_manager', on_success: 'notify_vendor_approved', on_failure: 'notify_vendor_rejected' },
            { key: 'notify_vendor_approved', capability: 'notification_send', input_mapping: { recipient_id: '$.context.submitter_id', template: 'vendor_approved' } },
            { key: 'notify_vendor_rejected', capability: 'notification_send', input_mapping: { recipient_id: '$.context.submitter_id', template: 'vendor_rejected' } },
          ],
        },
      },
    ]

    for (const tpl of templates) {
      const existing = await this.prisma.workflowTemplate.findFirst({
        where: { organizationId: orgId, name: tpl.name, departmentId: departments[tpl.department] },
      })

      if (existing) continue

      const template = await this.prisma.workflowTemplate.create({
        data: {
          organizationId: orgId,
          departmentId: departments[tpl.department],
          name: tpl.name,
          type: 'department_specific',
          isActive: true,
          createdBy: adminUserId,
        },
      })

      await this.prisma.workflowSpecification.create({
        data: {
          templateId: template.id,
          version: 1,
          spec: tpl.spec as any,
          publishedBy: adminUserId,
        },
      })

      this.logger.log(`Seeded template: ${tpl.name}`)
    }
  }

  private async seedPromptTemplates(): Promise<void> {
    const prompts = [
      {
        name: 'Policy Validation',
        capability: 'policy_validation',
        content: `You are a Policy Validation Agent operating within an Enterprise AI Workflow Operating System.

Your sole responsibility is to validate whether a submitted request or document complies with the relevant company policies.
You do NOT approve or reject — you only validate and flag issues.

Retrieved Policies:
{retrieved_context}

Request to Validate:
{request_data}

Instructions:
1. Read the request carefully
2. Check each field against the retrieved policies
3. Identify violations, missing information, or concerns
4. Produce your validation result

Respond ONLY with valid JSON:
{
  "is_valid": true|false,
  "confidence": 0.0,
  "reasoning": "...",
  "violations": [{"field": "...", "issue": "...", "policy_reference": "...", "severity": "blocking"|"warning"}],
  "compliant_fields": ["..."],
  "missing_information": ["..."],
  "policy_coverage": "full"|"partial"|"none",
  "recommendations": ["..."]
}`,
        variables: ['retrieved_context', 'request_data'],
      },
      {
        name: 'Approval Recommendation',
        capability: 'approval_recommendation',
        content: `You are an Approval Recommendation Agent operating within an Enterprise AI Workflow Operating System.

Your sole responsibility is to analyze a business request and produce a structured approval recommendation.

Retrieved Context:
{retrieved_context}

Request Under Review:
Type: {request_type}
Data: {request_data}

Instructions:
- Base recommendation ONLY on provided policies
- Do NOT invent policies
- If ambiguous, recommend 'escalate'
- Confidence must reflect policy clarity

Respond ONLY with valid JSON:
{
  "recommendation": "approve"|"reject"|"escalate",
  "confidence": 0.0,
  "reasoning": "...",
  "conditions": ["..."],
  "policy_references": ["..."],
  "risk_factors": ["..."],
  "escalation_reason": "..."
}`,
        variables: ['retrieved_context', 'request_type', 'request_data'],
      },
    ]

    for (const prompt of prompts) {
      const existing = await this.prisma.promptTemplate.findFirst({
        where: { capability: prompt.capability },
        orderBy: { version: 'desc' },
      })

      if (existing) continue

      await this.prisma.promptTemplate.create({
        data: {
          name: prompt.name,
          capability: prompt.capability,
          version: 1,
          content: prompt.content,
          variables: prompt.variables,
        },
      })

      this.logger.log(`Seeded prompt template: ${prompt.name}`)
    }
  }
}
