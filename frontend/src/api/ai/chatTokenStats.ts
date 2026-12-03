import { request } from '@/api/request'

export interface TokenStatsQuery {
  time_range?: 'day' | 'week' | 'month'
  start_date?: string
  end_date?: string
  dept_id?: number
  position_id?: number
  page_no?: number
  page_size?: number
}

export interface DeptTokenRankItem {
  dept_id: number
  dept_name: string
  total_tokens: number
  model_distribution: { model: string; tokens: number }[]
}

export interface AgentTokenRankItem {
  agent_id: number
  agent_name: string
  total_tokens: number
  user_count: number
  position_distribution: { position: string; tokens: number }[]
}

export interface UserTokenRankItem {
  user_id: number
  user_name: string
  avatar?: string | null
  dept_name: string
  position_name: string
  total_tokens: number
  agent_count: number
  position_distribution: { position: string; tokens: number }[]
}

export interface TokenOverviewOut {
  total_tokens: number
  total_chats: number
  active_agents: number
  active_users: number
  total_input_tokens?: number
  total_output_tokens?: number
  total_cached_tokens?: number
  cache_hit_rate?: number
}

export interface TokenTrendOut {
  items: { date: string; total_tokens: number }[]
  dates: string[]
}

export interface ChatTrendOut {
  items: { date: string; chat_count: number }[]
  dates: string[]
}

export interface ModelConsumptionOut {
  items: { model_name: string; tokens: number; percentage: number }[]
  total: number
}

export interface DeptTokenRankOut {
  items: DeptTokenRankItem[]
  total: number
}

export interface AgentTokenRankOut {
  items: AgentTokenRankItem[]
  total: number
}

export interface UserTokenRankOut {
  items: UserTokenRankItem[]
  total: number
}

/** 部门 Token 排行 */
export function fetchGetDeptTokenRank(query: TokenStatsQuery) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/dept_rank', 
    params: query 
  })
}

/** 智能体 Token 排行 */
export function fetchGetAgentTokenRank(query: TokenStatsQuery) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/agent_rank', 
    params: query 
  })
}

/** 用户 Token 排行 */
export function fetchGetUserTokenRank(query: TokenStatsQuery) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/user_rank', 
    params: query 
  })
}

/** Token 趋势 */
export function fetchGetTokenTrend(query: TokenStatsQuery) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/trend', 
    params: query 
  })
}

/** Token 概览 */
export function fetchGetTokenOverview(query: TokenStatsQuery) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/overview', 
    params: query 
  })
}

/** 聊天趋势 */
export function fetchGetChatTrend(query: TokenStatsQuery) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/chat_trend', 
    params: query 
  })
}

/** 模型消耗分布 */
export function fetchGetModelConsumption(query: TokenStatsQuery) {
  return request({ 
    method: 'get', 
    url: '/ai/ai_chat_token_stats/model_consumption', 
    params: query 
  })
}

const ChatTokenStatsAPI = {
  getDeptTokenRank: fetchGetDeptTokenRank,
  getAgentTokenRank: fetchGetAgentTokenRank,
  getUserTokenRank: fetchGetUserTokenRank,
  getTokenTrend: fetchGetTokenTrend,
  getTokenOverview: fetchGetTokenOverview,
  getChatTrend: fetchGetChatTrend,
  getModelConsumption: fetchGetModelConsumption,
}

export default ChatTokenStatsAPI

export const getTokenOverviewApi = fetchGetTokenOverview
export const getDeptTokenRankApi = fetchGetDeptTokenRank
export const getAgentTokenRankApi = fetchGetAgentTokenRank
export const getUserTokenRankApi = fetchGetUserTokenRank
export const getTokenTrendApi = fetchGetTokenTrend
export const getChatTrendApi = fetchGetChatTrend
export const getModelConsumptionApi = fetchGetModelConsumption
