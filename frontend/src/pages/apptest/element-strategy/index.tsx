import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

/** 元素策略已并入 APP 用例页「元素库」Tab，此路由保留兼容跳转 */
export default function AppAutomationElementStrategyPage() {
  const navigate = useNavigate()

  useEffect(() => {
    navigate('/apptest/case', { replace: true, state: { tab: 'element' } })
  }, [navigate])

  return null
}
