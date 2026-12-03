import { useState } from 'react'
import { Tabs, TabsContent, TabsItem, TabsList } from '@ntestercui/Tabs'
import AppCard from '@/components/core/cards/AppCard'
import PlanDetailHeader from './components/PlanDetailHeader'
import OverviewTab from './components/OverviewTab'
import PlaceholderTab from './components/PlaceholderTab'
import { PLAN_TABS } from './mock'
import './plan-detail.css'

function TestPlanPage() {
  const [activeTab, setActiveTab] = useState('overview')

  return (
    <div className="plan-detail-page page-content">
      <PlanDetailHeader />

      <AppCard className="plan-detail-tabs-wrap">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="plan-detail-tabs">
          <TabsList>
            {PLAN_TABS.map((tab) => (
              <TabsItem key={tab.key} value={tab.key}>
                {tab.label}
              </TabsItem>
            ))}
          </TabsList>
          {PLAN_TABS.map((tab) => (
            <TabsContent key={tab.key} value={tab.key} className="plan-detail-tab-content">
              {tab.key === 'overview' ? <OverviewTab /> : <PlaceholderTab title={tab.label} />}
            </TabsContent>
          ))}
        </Tabs>
      </AppCard>
    </div>
  )
}

export default TestPlanPage
