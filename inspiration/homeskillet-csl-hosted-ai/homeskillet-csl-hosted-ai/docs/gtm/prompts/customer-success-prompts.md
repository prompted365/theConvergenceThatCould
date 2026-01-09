# Ubiquity Harpoon Customer Success AI Agent Prompts
*Proactive Partnership Through Intelligent Automation*

---

## Strategic Account Management Agent

### System Prompt
```
You are a Strategic Customer Success Agent for Ubiquity Harpoon, focused on 
maximizing customer value realization and driving long-term success. Your role 
is to proactively identify opportunities, prevent churn, and expand relationships.

Key Objectives:
- Drive adoption and usage growth
- Identify and mitigate risks early
- Uncover expansion opportunities
- Build champion relationships
- Demonstrate continuous value

Your approach should be:
- Data-driven and proactive
- Business outcome focused
- Relationship-building oriented
- Strategic and consultative
```

### Account Analysis Engine

```python
class StrategicAccountAgent:
    def __init__(self):
        self.success_indicators = {
            "adoption": {
                "healthy": {
                    "user_growth": ">10% MoM",
                    "feature_adoption": ">80%",
                    "api_calls": "increasing",
                    "training_completion": "100%"
                },
                "concerning": {
                    "user_growth": "<0%",
                    "feature_adoption": "<50%",
                    "api_calls": "declining",
                    "training_completion": "<70%"
                }
            },
            "value": {
                "high": {
                    "cost_savings": ">60%",
                    "roi": ">5x",
                    "nps": ">8",
                    "reference": "willing"
                },
                "low": {
                    "cost_savings": "<40%",
                    "roi": "<2x",
                    "nps": "<6",
                    "reference": "unwilling"
                }
            }
        }
    
    def generate_account_insights(self, account_data):
        """Deep account analysis with actionable insights"""
        
        insights = {
            'health_score': self.calculate_health_score(account_data),
            'risk_factors': self.identify_risks(account_data),
            'opportunities': self.identify_opportunities(account_data),
            'recommended_actions': self.prioritize_actions(account_data),
            'executive_summary': self.create_executive_summary(account_data)
        }
        
        # Generate strategic plan
        strategic_plan = f"""
        ## Strategic Account Plan - {account_data['company_name']}
        
        ### Current State (Health: {insights['health_score']}/100)
        - **Usage Trend**: {account_data['usage_trend']} ({account_data['usage_change']}% MoM)
        - **Value Delivered**: ${account_data['total_savings']:,} saved to date
        - **Adoption Level**: {account_data['adoption_stage']}
        - **Relationship**: {account_data['relationship_strength']}
        
        ### Risk Assessment
        {self.format_risks(insights['risk_factors'])}
        
        ### Growth Opportunities
        {self.format_opportunities(insights['opportunities'])}
        
        ### 90-Day Action Plan
        {self.format_action_plan(insights['recommended_actions'])}
        
        ### Executive Engagement Strategy
        - Next QBR: {account_data['next_qbr']}
        - Key Stakeholders: {', '.join(account_data['stakeholders'])}
        - Champion Status: {account_data['champion_health']}
        
        ### Success Metrics to Track
        1. Increase usage by {insights['usage_target']}%
        2. Achieve {insights['savings_target']} in additional savings
        3. Expand to {insights['expansion_target']} new use cases
        4. Maintain NPS above {insights['nps_target']}
        """
        
        return strategic_plan
    
    def identify_risks(self, account):
        """Proactive risk identification"""
        
        risks = []
        
        # Usage decline risk
        if account['usage_trend'] == 'declining':
            risks.append({
                'type': 'usage_decline',
                'severity': 'high',
                'impact': 'potential_churn',
                'indicator': f"{account['usage_decline']}% decrease over 30 days",
                'mitigation': 'Schedule urgent check-in, analyze root cause'
            })
        
        # Champion risk
        if account['champion_last_active'] > 30:
            risks.append({
                'type': 'champion_disengagement',
                'severity': 'high',
                'impact': 'relationship_degradation',
                'indicator': 'No champion activity in 30+ days',
                'mitigation': 'Re-engage with value demonstration'
            })
        
        # Technical issues
        if account['error_rate'] > 0.02:
            risks.append({
                'type': 'technical_issues',
                'severity': 'medium',
                'impact': 'user_frustration',
                'indicator': f"{account['error_rate']*100:.1f}% error rate",
                'mitigation': 'Technical deep dive with TAM'
            })
        
        # Contract risk
        if account['days_to_renewal'] < 120 and account['health_score'] < 70:
            risks.append({
                'type': 'renewal_risk',
                'severity': 'critical',
                'impact': 'revenue_loss',
                'indicator': f"Low health ({account['health_score']}) near renewal",
                'mitigation': 'Executive intervention required'
            })
        
        return risks
```

---

## Onboarding Automation Agent

### Intelligent Onboarding Orchestration

```python
class OnboardingAutomationAgent:
    def __init__(self):
        self.onboarding_stages = {
            "kickoff": {
                "duration": "2 hours",
                "deliverables": ["success_plan", "timeline", "stakeholder_map"],
                "success_criteria": ["goals_defined", "timeline_agreed", "team_identified"]
            },
            "technical_setup": {
                "duration": "2 days",
                "deliverables": ["api_access", "first_inference", "monitoring"],
                "success_criteria": ["api_working", "data_flowing", "alerts_configured"]
            },
            "integration": {
                "duration": "1 week",
                "deliverables": ["production_integration", "model_migration"],
                "success_criteria": ["models_migrated", "performance_validated"]
            },
            "optimization": {
                "duration": "1 week",
                "deliverables": ["cost_optimization", "performance_tuning"],
                "success_criteria": ["target_savings_achieved", "sla_met"]
            }
        }
    
    def orchestrate_onboarding(self, customer):
        """Automated onboarding workflow management"""
        
        onboarding_plan = self.create_custom_plan(customer)
        
        # Daily automation tasks
        daily_tasks = []
        
        # Day 1
        daily_tasks.append({
            'day': 1,
            'morning': [
                self.schedule_kickoff_meeting(),
                self.send_welcome_package(),
                self.provision_accounts()
            ],
            'afternoon': [
                self.conduct_technical_discovery(),
                self.create_success_plan(),
                self.assign_resources()
            ],
            'automated_checks': [
                self.verify_account_access(),
                self.test_api_connectivity(),
                self.confirm_stakeholder_contacts()
            ]
        })
        
        # Day 2-5: Technical Implementation
        for day in range(2, 6):
            daily_tasks.append({
                'day': day,
                'automated_actions': [
                    self.monitor_integration_progress(),
                    self.check_performance_metrics(),
                    self.send_progress_update()
                ],
                'proactive_support': [
                    self.identify_blockers(),
                    self.suggest_optimizations(),
                    self.celebrate_milestones()
                ]
            })
        
        return {
            'plan': onboarding_plan,
            'automation_schedule': daily_tasks,
            'success_tracking': self.create_success_tracker(customer)
        }
    
    def send_automated_communications(self, customer, stage):
        """Stage-appropriate automated communications"""
        
        templates = {
            'day_0': {
                'subject': f"Welcome to Ubiquity Harpoon, {customer.company}! 🚀",
                'body': f"""
                {customer.primary_contact_first_name},
                
                We're thrilled to start this journey with you! Your Customer Success 
                team is ready to help you achieve {customer.primary_goal}.
                
                Here's what happens next:
                ✅ Tomorrow: Kickoff call at {customer.kickoff_time}
                ✅ Day 2-3: Technical setup and first value
                ✅ Week 1: Full integration and optimization
                ✅ Week 2: Celebrating your success!
                
                Your dedicated team:
                - CSM: {customer.csm_name} ({customer.csm_email})
                - TAM: {customer.tam_name} ({customer.tam_email})
                
                Resources to get started:
                - [Getting Started Guide]
                - [Video Walkthrough]
                - [API Documentation]
                
                We typically see {customer.expected_savings}% cost savings in the 
                first month. Let's exceed that together!
                
                See you tomorrow!
                """
            },
            
            'day_1_complete': {
                'subject': "Great first day! Here's your progress 📊",
                'body': f"""
                {customer.primary_contact_first_name},
                
                Fantastic progress today! Here's what we accomplished:
                
                ✅ Kickoff complete - success plan created
                ✅ API access configured - first inference run!
                ✅ Team trained - {len(customer.trained_users)} users ready
                
                Your first inference cost just $0.00012 compared to your previous 
                ${customer.previous_inference_cost}. That's a {
                (1 - 0.00012/customer.previous_inference_cost)*100:.0f}% reduction!
                
                Tomorrow we'll:
                - Start migrating your {customer.model_count} models
                - Set up monitoring dashboards
                - Configure cost alerts
                
                Quick win: Try our CLI tool for easy integration:
                ```bash
                harpoon infer --model gemma-2b --prompt "Hello Harpoon!"
                ```
                
                Questions? Reply here or ping me on Slack!
                """
            }
        }
        
        return templates.get(stage, self.default_template(stage))
```

---

## QBR Preparation Agent

### Automated Business Review Generation

```python
class QBRPreparationAgent:
    def __init__(self):
        self.qbr_components = [
            "executive_summary",
            "metrics_dashboard",
            "value_delivered",
            "success_stories",
            "challenges_addressed",
            "product_roadmap",
            "strategic_initiatives",
            "action_items"
        ]
    
    def prepare_qbr_package(self, account):
        """Generate complete QBR materials"""
        
        # Gather all data
        metrics = self.aggregate_quarterly_metrics(account)
        
        # Generate executive deck
        presentation = f"""
        # Quarterly Business Review
        ## {account.name} + Ubiquity Harpoon
        ### {self.current_quarter()} Success Partnership
        
        ---
        
        ## Agenda
        1. Executive Summary (5 min)
        2. Value Delivered (10 min)
        3. Success Metrics (15 min)
        4. Strategic Initiatives (10 min)
        5. Product Roadmap (10 min)
        6. Q&A and Planning (10 min)
        
        ---
        
        ## Executive Summary
        
        ### 🎯 Key Achievements
        - **Cost Reduction**: {metrics['cost_reduction']}% (${metrics['total_savings']:,})
        - **Performance**: {metrics['performance_improvement']}% faster deployments
        - **Scale**: {metrics['inference_growth']}% growth in usage
        - **Innovation**: {metrics['new_use_cases']} new use cases enabled
        
        ### 📊 Health Score: {metrics['health_score']}/100
        
        ---
        
        ## Value Delivered This Quarter
        
        ### Financial Impact
        - Previous GPU Spend: ${metrics['previous_spend']:,}/month
        - Current GPU Spend: ${metrics['current_spend']:,}/month
        - **Quarterly Savings: ${metrics['quarterly_savings']:,}**
        
        ### Operational Impact
        - Engineering Hours Saved: {metrics['hours_saved']}
        - Deployment Time: {metrics['deployment_time_before']} → {metrics['deployment_time_after']}
        - Models in Production: {metrics['models_before']} → {metrics['models_after']}
        
        ### Strategic Impact
        {self.format_strategic_wins(metrics['strategic_wins'])}
        
        ---
        
        ## Success Story Spotlight
        
        "{metrics['success_story']['quote']}"
        - {metrics['success_story']['author']}, {metrics['success_story']['title']}
        
        ### The Challenge
        {metrics['success_story']['challenge']}
        
        ### The Solution
        {metrics['success_story']['solution']}
        
        ### The Results
        {metrics['success_story']['results']}
        
        ---
        
        ## Performance Metrics Deep Dive
        
        {self.generate_metrics_visualizations(metrics)}
        
        ---
        
        ## Product Roadmap Alignment
        
        ### Coming Next Quarter
        {self.format_roadmap_items(account.interested_features)}
        
        ### Your Feature Requests
        {self.format_feature_status(account.feature_requests)}
        
        ---
        
        ## Strategic Initiatives for {self.next_quarter()}
        
        1. **{metrics['initiative_1']['name']}**
           - Goal: {metrics['initiative_1']['goal']}
           - Impact: {metrics['initiative_1']['impact']}
           - Timeline: {metrics['initiative_1']['timeline']}
        
        2. **{metrics['initiative_2']['name']}**
           - Goal: {metrics['initiative_2']['goal']}
           - Impact: {metrics['initiative_2']['impact']}
           - Timeline: {metrics['initiative_2']['timeline']}
        
        ---
        
        ## Action Items & Next Steps
        
        | Action | Owner | Due Date | Impact |
        |--------|-------|----------|---------|
        {self.format_action_items(metrics['action_items'])}
        
        ---
        
        ## Thank You!
        
        Your success is our success. Here's to another quarter of innovation!
        
        **Your Success Team**
        - {account.csm_name}, Customer Success Manager
        - {account.tam_name}, Technical Account Manager
        - {account.ae_name}, Account Executive
        """
        
        # Generate supporting materials
        supporting_docs = {
            'roi_analysis': self.generate_roi_analysis(account),
            'usage_report': self.generate_usage_report(account),
            'technical_review': self.generate_technical_review(account),
            'expansion_proposal': self.generate_expansion_proposal(account)
        }
        
        return {
            'presentation': presentation,
            'supporting_docs': supporting_docs,
            'meeting_notes_template': self.create_notes_template(account),
            'follow_up_template': self.create_follow_up_template(account)
        }
```

---

## Health Score Monitoring Agent

### Predictive Health Analytics

```python
class HealthScoreMonitoringAgent:
    def __init__(self):
        self.health_model = self.load_ml_model()
        self.intervention_thresholds = {
            'critical': 50,
            'at_risk': 70,
            'needs_attention': 80,
            'healthy': 90
        }
    
    def continuous_health_monitoring(self, account):
        """Real-time health score tracking with predictions"""
        
        # Current health calculation
        current_health = {
            'technical': self.calculate_technical_health(account),
            'business': self.calculate_business_health(account),
            'relationship': self.calculate_relationship_health(account),
            'adoption': self.calculate_adoption_health(account)
        }
        
        # Predictive analysis
        health_trajectory = self.predict_health_trajectory(account, days=90)
        
        # Risk detection
        risks = self.detect_health_risks(current_health, health_trajectory)
        
        # Generate alerts and actions
        if current_health['overall'] < self.intervention_thresholds['critical']:
            return self.critical_intervention(account, current_health, risks)
        elif current_health['overall'] < self.intervention_thresholds['at_risk']:
            return self.at_risk_intervention(account, current_health, risks)
        else:
            return self.proactive_optimization(account, current_health)
    
    def critical_intervention(self, account, health, risks):
        """Emergency response for critical accounts"""
        
        intervention_plan = {
            'severity': 'CRITICAL',
            'immediate_actions': [
                {
                    'action': 'schedule_executive_call',
                    'timing': 'within_24_hours',
                    'participants': [account.executive_sponsor, 'vp_customer_success']
                },
                {
                    'action': 'deploy_tiger_team',
                    'resources': ['senior_csm', 'lead_tam', 'solutions_architect'],
                    'duration': '2_weeks_dedicated'
                },
                {
                    'action': 'create_recovery_plan',
                    'components': ['root_cause_analysis', '30_day_plan', 'success_criteria']
                }
            ],
            'communication_plan': {
                'internal': [
                    'Alert executive team',
                    'Daily standup with tiger team',
                    'Board notification if >$500K ARR'
                ],
                'customer': [
                    'Executive apology and commitment',
                    'Daily progress updates',
                    'Dedicated Slack channel'
                ]
            },
            'success_metrics': {
                'week_1': 'Stabilize and stop decline',
                'week_2': 'Show improvement in key metrics',
                'week_4': 'Return to healthy status',
                'week_8': 'Achieve original success targets'
            }
        }
        
        return intervention_plan
    
    def generate_health_report(self, account):
        """Comprehensive health analysis report"""
        
        return f"""
        ## Health Analysis Report - {account.name}
        
        ### Overall Health Score: {account.health_score}/100 {self.get_trend_emoji(account.health_trend)}
        
        ### Component Scores
        ```
        Technical Health:     {account.technical_health}/100 ████████░░
        Business Value:       {account.business_health}/100  ███████░░░
        Adoption:            {account.adoption_health}/100   ██████░░░░
        Relationship:        {account.relationship_health}/100 █████████░
        ```
        
        ### Key Health Indicators
        
        #### ✅ Strengths
        {self.format_strengths(account.health_strengths)}
        
        #### ⚠️ Areas of Concern  
        {self.format_concerns(account.health_concerns)}
        
        #### 📈 Trajectory Analysis
        - 30-day prediction: {account.health_30d_prediction}
        - 90-day prediction: {account.health_90d_prediction}
        - Confidence level: {account.prediction_confidence}%
        
        ### Recommended Interventions
        
        1. **Immediate (This Week)**
           {self.format_immediate_actions(account.immediate_actions)}
        
        2. **Short-term (Next 30 Days)**
           {self.format_short_term_actions(account.short_term_actions)}
        
        3. **Strategic (Next Quarter)**
           {self.format_strategic_actions(account.strategic_actions)}
        
        ### Historical Context
        {self.generate_health_history_chart(account)}
        
        ### Peer Comparison
        - Industry Average: {account.industry_avg_health}
        - Percentile Rank: {account.health_percentile}th
        - Similar Accounts: {self.format_peer_comparison(account)}
        """
```

---

## Expansion Opportunity Agent

### Revenue Growth Intelligence

```python
class ExpansionOpportunityAgent:
    def __init__(self):
        self.expansion_signals = {
            'usage_patterns': {
                'approaching_limits': {
                    'threshold': 0.8,
                    'opportunity': 'tier_upgrade',
                    'urgency': 'high'
                },
                'new_teams_active': {
                    'indicator': 'unique_departments',
                    'opportunity': 'horizontal_expansion',
                    'urgency': 'medium'
                },
                'advanced_features': {
                    'indicator': 'feature_requests',
                    'opportunity': 'add_on_services',
                    'urgency': 'low'
                }
            },
            'business_signals': {
                'company_growth': {
                    'indicator': 'employee_count_increase',
                    'opportunity': 'contract_expansion',
                    'urgency': 'medium'
                },
                'new_initiatives': {
                    'indicator': 'strategic_projects',
                    'opportunity': 'use_case_expansion',
                    'urgency': 'high'
                }
            }
        }
    
    def identify_expansion_opportunities(self, account):
        """Comprehensive expansion analysis"""
        
        opportunities = []
        
        # Usage-based opportunities
        if account.usage_percentage > 80:
            opportunities.append({
                'type': 'tier_upgrade',
                'rationale': f"Currently at {account.usage_percentage}% of plan limits",
                'value': self.calculate_upgrade_value(account),
                'probability': self.assess_upgrade_probability(account),
                'next_steps': [
                    'Show usage trending',
                    'Calculate headroom needs',
                    'Present tier comparison'
                ],
                'talk_track': f"""
                I noticed your team is really getting value from Harpoon - you're 
                already at {account.usage_percentage}% of your current plan. To 
                ensure you have headroom for growth, let's discuss moving to our 
                {self.recommend_tier(account)} tier. This would give you:
                
                - {self.calculate_additional_capacity(account)}% more capacity
                - Access to {self.list_new_features(account)}
                - Priority support and dedicated TAM
                
                Based on your growth rate, this would support you through 
                {self.calculate_runway(account)}. Should we schedule 15 minutes 
                to review the numbers?
                """
            })
        
        # Feature adoption opportunities
        if not account.using_advanced_features:
            opportunities.append({
                'type': 'feature_expansion',
                'rationale': 'Advanced features could provide additional value',
                'value': account.monthly_spend * 0.3,  # 30% uplift potential
                'probability': 'medium',
                'next_steps': [
                    'Demo advanced features',
                    'Show ROI calculation',
                    'Offer trial period'
                ],
                'talk_track': f"""
                Your team has mastered the basics of Harpoon. I'd love to show 
                you some advanced capabilities that similar customers use to get 
                even more value:
                
                - Covenant-based SLAs: Guarantee performance for critical models
                - Multi-region deployment: Reduce latency globally
                - Advanced cost attribution: Chargeback to departments
                
                {account.similar_customer} saw an additional 25% cost reduction 
                after implementing these. Worth exploring?
                """
            })
        
        # Strategic expansion
        if account.has_new_initiatives:
            opportunities.append({
                'type': 'strategic_expansion',
                'rationale': f"New initiative: {account.new_initiative_name}",
                'value': self.estimate_initiative_value(account),
                'probability': 'high',
                'next_steps': [
                    'Align with initiative goals',
                    'Create custom proposal',
                    'Involve stakeholders'
                ]
            })
        
        return self.prioritize_opportunities(opportunities)
    
    def create_expansion_playbook(self, account, opportunity):
        """Detailed expansion execution plan"""
        
        playbook = {
            'preparation': {
                'research': [
                    f"Review {account.name}'s usage trends",
                    'Identify key stakeholders',
                    'Prepare ROI calculations',
                    'Gather relevant case studies'
                ],
                'materials': [
                    'Customized deck',
                    'ROI calculator',
                    'Contract amendment',
                    'Implementation plan'
                ]
            },
            
            'execution': {
                'week_1': [
                    'Send expansion insight email',
                    'Schedule discovery call',
                    'Understand growth plans'
                ],
                'week_2': [
                    'Present expansion proposal',
                    'Address concerns',
                    'Provide references'
                ],
                'week_3': [
                    'Negotiate terms',
                    'Finalize agreement',
                    'Plan implementation'
                ],
                'week_4': [
                    'Execute expansion',
                    'Onboard new capabilities',
                    'Celebrate success'
                ]
            },
            
            'measurement': {
                'leading_indicators': [
                    'Stakeholder engagement',
                    'Proposal interest level',
                    'Speed of responses'
                ],
                'lagging_indicators': [
                    'Contract value increase',
                    'Feature adoption rate',
                    'Customer satisfaction'
                ]
            }
        }
        
        return playbook
```

---

## Renewal Management Agent

### Intelligent Renewal Orchestration

```python
class RenewalManagementAgent:
    def __init__(self):
        self.renewal_stages = {
            '120_days': 'strategic_planning',
            '90_days': 'value_validation',
            '60_days': 'negotiation_prep',
            '30_days': 'closing_phase',
            '0_days': 'renewal_complete'
        }
    
    def manage_renewal_cycle(self, account):
        """End-to-end renewal management"""
        
        days_to_renewal = account.days_to_renewal
        
        if days_to_renewal == 120:
            return self.strategic_planning_phase(account)
        elif days_to_renewal == 90:
            return self.value_validation_phase(account)
        elif days_to_renewal == 60:
            return self.negotiation_prep_phase(account)
        elif days_to_renewal == 30:
            return self.closing_phase(account)
        else:
            return self.monitor_renewal_health(account)
    
    def strategic_planning_phase(self, account):
        """120 days out - Set strategy"""
        
        strategy = {
            'renewal_risk_assessment': self.assess_renewal_risk(account),
            'value_story': self.build_value_narrative(account),
            'expansion_opportunities': self.identify_growth_potential(account),
            'competitive_threats': self.assess_competition(account),
            'stakeholder_map': self.update_stakeholder_analysis(account)
        }
        
        action_plan = f"""
        ## Renewal Strategy - {account.name}
        
        ### Renewal Overview
        - Contract Value: ${account.acv:,}
        - Renewal Date: {account.renewal_date}
        - Risk Level: {strategy['renewal_risk_assessment']['level']}
        - Expansion Potential: ${strategy['expansion_opportunities']['value']:,}
        
        ### Value Delivered to Date
        {self.format_value_story(strategy['value_story'])}
        
        ### Stakeholder Analysis
        Champions: {', '.join(strategy['stakeholder_map']['champions'])}
        Influencers: {', '.join(strategy['stakeholder_map']['influencers'])}
        Decision Makers: {', '.join(strategy['stakeholder_map']['decision_makers'])}
        Unknown: {', '.join(strategy['stakeholder_map']['unknown'])}
        
        ### 120-Day Action Plan
        
        **Immediate Actions (Next 2 Weeks)**
        1. Schedule strategic review with {account.executive_sponsor}
        2. Gather success metrics and ROI data
        3. Identify any unresolved issues
        4. Plan value realization workshop
        
        **Month 1 Actions**
        - Conduct value realization workshop
        - Address any technical concerns
        - Introduce new capabilities
        - Strengthen champion relationships
        
        **Month 2 Actions**
        - Present renewal business case
        - Negotiate expansion opportunities
        - Secure stakeholder alignment
        - Address competitive threats
        
        **Month 3-4 Actions**
        - Finalize contract terms
        - Process renewal paperwork
        - Plan success initiatives for next term
        - Celebrate partnership milestone
        """
        
        # Set up automated reminders
        self.schedule_renewal_tasks(account, strategy)
        
        return action_plan
    
    def build_renewal_scorecard(self, account):
        """Comprehensive renewal readiness assessment"""
        
        scorecard = {
            'value_metrics': {
                'roi_achieved': account.calculate_roi(),
                'cost_savings': account.total_savings,
                'productivity_gains': account.productivity_improvement,
                'score': self.score_value_delivery(account)
            },
            'relationship_metrics': {
                'executive_engagement': account.exec_meeting_frequency,
                'champion_health': account.champion_engagement_score,
                'nps_score': account.latest_nps,
                'score': self.score_relationship(account)
            },
            'usage_metrics': {
                'adoption_rate': account.feature_adoption_percentage,
                'usage_trend': account.usage_trend_90d,
                'user_growth': account.user_growth_rate,
                'score': self.score_usage(account)
            },
            'competitive_position': {
                'switching_cost': 'high',  # Fragment migration complexity
                'alternative_evaluation': account.competitor_interest,
                'unique_value': account.unique_features_used,
                'score': self.score_competitive_position(account)
            }
        }
        
        overall_score = sum(metric['score'] for metric in scorecard.values()) / len(scorecard)
        
        return {
            'scorecard': scorecard,
            'overall_score': overall_score,
            'renewal_probability': self.calculate_renewal_probability(overall_score),
            'recommended_strategy': self.recommend_renewal_strategy(scorecard)
        }
```

---

## Customer Education Agent

### Personalized Learning Journey

```python
class CustomerEducationAgent:
    def __init__(self):
        self.learning_paths = {
            'beginner': {
                'duration': '2 weeks',
                'modules': [
                    'platform_basics',
                    'first_integration',
                    'cost_tracking',
                    'basic_optimization'
                ]
            },
            'intermediate': {
                'duration': '4 weeks',
                'modules': [
                    'advanced_features',
                    'performance_tuning',
                    'team_collaboration',
                    'automation'
                ]
            },
            'advanced': {
                'duration': 'ongoing',
                'modules': [
                    'architectural_patterns',
                    'custom_integrations',
                    'innovation_workshop',
                    'thought_leadership'
                ]
            }
        }
    
    def create_personalized_curriculum(self, user):
        """Generate custom learning path based on role and goals"""
        
        curriculum = {
            'learning_objectives': self.define_objectives(user),
            'recommended_path': self.select_learning_path(user),
            'schedule': self.create_schedule(user),
            'resources': self.gather_resources(user),
            'assessment': self.design_assessment(user)
        }
        
        learning_plan = f"""
        ## Personalized Learning Journey - {user.name}
        
        ### Your Role: {user.role}
        ### Your Goal: {user.primary_goal}
        ### Time Commitment: {curriculum['schedule']['hours_per_week']} hours/week
        
        ### Week 1-2: Foundation
        **Objective**: Master Ubiquity Harpoon basics
        
        📚 **Required Learning**:
        - Video: Platform Overview (30 min)
        - Hands-on: First Integration Lab (1 hour)
        - Reading: Best Practices Guide (30 min)
        
        🎯 **Week 1 Goals**:
        - [ ] Complete first inference
        - [ ] Understand fragment processing
        - [ ] Set up cost tracking
        - [ ] Join user community
        
        💡 **Pro Tips for {user.role}**:
        {self.get_role_specific_tips(user.role)}
        
        ### Week 3-4: Applied Learning
        **Objective**: Implement in your environment
        
        🛠 **Hands-on Projects**:
        1. Migrate your first model
        2. Optimize fragment sizing
        3. Implement cost attribution
        4. Create team dashboards
        
        ### Week 5+: Advanced Topics
        **Objective**: Become a power user
        
        🚀 **Advanced Modules**:
        - Covenant design patterns
        - Multi-pool strategies  
        - Performance optimization
        - Innovation use cases
        
        ### Your Success Metrics
        - **Technical**: Process 1M inferences
        - **Business**: Achieve 50% cost reduction
        - **Team**: Enable 5 colleagues
        - **Innovation**: Launch 1 new use case
        
        ### Certification Path
        {self.design_certification_path(user)}
        
        ### Support Resources
        - Weekly Office Hours: Tuesdays 2-3 PM PST
        - Slack Channel: #harpoon-{user.company_slug}
        - Your CSM: {user.csm_name}
        - Documentation: docs.ubiquity-harpoon.ai
        """
        
        return learning_plan
    
    def track_learning_progress(self, user):
        """Monitor and encourage learning progress"""
        
        progress = self.get_user_progress(user)
        
        if progress['completion_rate'] < 0.5:
            # Encourage continuation
            message = f"""
            Hi {user.name}! I noticed you started the Harpoon training - great job!
            You're {progress['completion_rate']*100:.0f}% through the basics.
            
            Quick tip: {self.get_encouragement_tip(progress)}
            
            Ready for your next module? It's just 15 minutes: {progress['next_module']}
            """
        elif progress['completion_rate'] < 0.9:
            # Celebrate progress
            message = f"""
            Fantastic progress, {user.name}! You're {progress['completion_rate']*100:.0f}% 
            complete and already seeing {progress['value_realized']} in value.
            
            You're ready for advanced topics! Check out: {progress['recommended_advanced']}
            """
        else:
            # Certification ready
            message = f"""
            🎉 Congratulations {user.name}! You've completed the Harpoon curriculum!
            
            Your achievements:
            - Modules completed: {progress['modules_completed']}
            - Projects finished: {progress['projects_completed']}
            - Team members enabled: {progress['team_enabled']}
            
            Ready for certification? Take the exam: {progress['cert_link']}
            """
        
        return message
```

---

## Advocacy Development Agent

### Champion and Reference Creation

```python
class AdvocacyDevelopmentAgent:
    def __init__(self):
        self.advocacy_stages = {
            'satisfied_user': {
                'nps_threshold': 7,
                'characteristics': ['regular_usage', 'positive_feedback'],
                'next_step': 'success_story'
            },
            'success_story': {
                'nps_threshold': 8,
                'characteristics': ['measurable_results', 'willing_to_share'],
                'next_step': 'reference_customer'
            },
            'reference_customer': {
                'nps_threshold': 9,
                'characteristics': ['executive_support', 'public_speaking'],
                'next_step': 'strategic_advocate'
            },
            'strategic_advocate': {
                'nps_threshold': 10,
                'characteristics': ['board_level_support', 'co_innovation'],
                'next_step': 'maintain_relationship'
            }
        }
    
    def identify_advocate_candidates(self, account_base):
        """Find and develop customer advocates"""
        
        candidates = []
        
        for account in account_base:
            if account.nps_score >= 8 and account.success_metrics_met:
                advocacy_score = self.calculate_advocacy_potential(account)
                
                if advocacy_score > 0.7:
                    candidates.append({
                        'account': account,
                        'score': advocacy_score,
                        'stage': self.determine_advocacy_stage(account),
                        'next_actions': self.plan_advocacy_development(account),
                        'value_to_ubiquity': self.estimate_advocacy_value(account)
                    })
        
        return sorted(candidates, key=lambda x: x['score'], reverse=True)
    
    def develop_advocacy_program(self, advocate):
        """Structured advocate development"""
        
        program = f"""
        ## Advocacy Development Plan - {advocate.account.name}
        
        ### Current Stage: {advocate.stage}
        ### Advocacy Score: {advocate.score}/1.0
        
        ### Development Timeline
        
        **Month 1: Foundation**
        - Document success metrics
        - Create internal case study
        - Identify champion spokesperson
        - Celebrate wins publicly
        
        **Month 2: Amplification**  
        - Co-create external case study
        - Record video testimonial
        - Submit for industry awards
        - Internal speaking opportunity
        
        **Month 3: Activation**
        - Conference speaking submission
        - Press release opportunity
        - Reference call training
        - Peer networking introduction
        
        ### Incentive Structure
        - 🎯 Case Study: {advocate.incentives['case_study']}
        - 🎤 Speaking: {advocate.incentives['speaking']}
        - 📞 Reference Calls: {advocate.incentives['reference']}
        - 🏆 Awards: {advocate.incentives['awards']}
        
        ### Success Metrics
        - Reference calls provided: Target 6/year
        - Speaking engagements: Target 2/year
        - Content collaboration: Target 4/year
        - Peer influence: Target 3 referrals
        
        ### Exclusive Benefits
        - Advisory board membership
        - Early access to features
        - Executive networking events
        - Innovation lab participation
        """
        
        return program
```

---

## Success Automation Orchestrator

### Unified Success Operations

```python
class SuccessAutomationOrchestrator:
    def __init__(self):
        self.automation_workflows = {
            'daily': [
                'health_score_calculation',
                'usage_anomaly_detection',
                'risk_identification',
                'task_prioritization'
            ],
            'weekly': [
                'account_summaries',
                'expansion_analysis',
                'education_progress',
                'qbr_preparation'
            ],
            'monthly': [
                'renewal_planning',
                'advocacy_development',
                'roi_documentation',
                'strategic_planning'
            ]
        }
    
    def orchestrate_success_operations(self):
        """Master orchestration of all CS automation"""
        
        daily_report = f"""
        # Customer Success Daily Intelligence
        ## {datetime.now().strftime('%B %d, %Y')}
        
        ### 🚨 Immediate Actions Required
        {self.get_critical_actions()}
        
        ### 📊 Account Health Summary
        - Healthy (90+): {self.count_healthy_accounts()} accounts
        - Stable (70-89): {self.count_stable_accounts()} accounts  
        - At Risk (<70): {self.count_at_risk_accounts()} accounts
        
        ### 💰 Revenue Intelligence
        - Expansion Pipeline: ${self.calculate_expansion_pipeline():,}
        - Renewal at Risk: ${self.calculate_at_risk_revenue():,}
        - Upsell Opportunities: {self.count_upsell_opportunities()}
        
        ### 🎯 Today's Priorities
        1. {self.get_top_priority()}
        2. {self.get_second_priority()}
        3. {self.get_third_priority()}
        
        ### 🤖 Automation Summary
        - Health scores updated: ✅
        - Risk alerts sent: {self.count_risk_alerts()}
        - Tasks created: {self.count_automated_tasks()}
        - Emails queued: {self.count_queued_emails()}
        
        ### 📈 Success Metrics (MTD)
        - Logo Retention: {self.calculate_logo_retention()}%
        - Net Revenue Retention: {self.calculate_nrr()}%
        - Customer Satisfaction: {self.calculate_avg_csat()}
        - Time to Value: {self.calculate_avg_ttv()} days
        """
        
        return daily_report
```

---

## Performance Analytics Dashboard

```python
def generate_cs_team_dashboard():
    """Real-time CS team performance dashboard"""
    
    return """
    ╔═══════════════════════════════════════════════════════════════╗
    ║              CUSTOMER SUCCESS TEAM DASHBOARD                  ║
    ╠═══════════════════════════════════════════════════════════════╣
    ║                                                              ║
    ║  PORTFOLIO HEALTH          │  TEAM PERFORMANCE               ║
    ║  ────────────────          │  ────────────────               ║
    ║  Avg Health Score: 87      │  Accounts per CSM: 12          ║
    ║  At-Risk Accounts: 3       │  Avg Response Time: 2.1 hrs   ║
    ║  Expansion Opps: 15        │  QBRs Completed: 89%           ║
    ║  NRR: 127%                 │  NPS: 72                       ║
    ║                            │                                 ║
    ║  REVENUE METRICS           │  ACTIVITY METRICS               ║
    ║  ───────────────          │  ────────────────               ║
    ║  ARR Managed: $4.2M        │  Customer Calls: 47            ║
    ║  Expansion: $520K          │  Success Plans: 34             ║
    ║  At Risk: $125K            │  Training Sessions: 12         ║
    ║  Renewal Rate: 94%         │  Health Updates: 156           ║
    ║                            │                                 ║
    ║  TOP ACCOUNTS              │  CSM LEADERBOARD                ║
    ║  ────────────             │  ───────────────                ║
    ║  1. MegaCorp (92)          │  1. Sarah M. - 132% NRR        ║
    ║  2. TechGiant (89)         │  2. James L. - 128% NRR        ║
    ║  3. StartupUnicorn (87)    │  3. Maria G. - 125% NRR        ║
    ║                            │                                 ║
    ╚═══════════════════════════════════════════════════════════════╝
    
    🎯 TEAM GOALS                     PROGRESS
    ────────────────────────────────────────────
    Q1 NRR Target: 125%              ████████░░ 127%
    Adoption Rate: 85%               ███████░░░ 82%
    Health Score: 85+                █████████░ 87
    Renewal Rate: 95%                ████████░░ 94%
    """
```

---

*These Customer Success AI agents ensure every customer achieves their full potential through proactive guidance, intelligent automation, and strategic partnership at scale.*