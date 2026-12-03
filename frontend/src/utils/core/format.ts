import dayjs from 'dayjs'

export const formatDate = (date?: string | Date, format = 'YYYY-MM-DD HH:mm:ss'): string => {
  if (!date) return '-'
  return dayjs(date).format(format)
}

export const formatNumber = (num: number | string | null | undefined, decimals = 0): string => {
  if (num === null || num === undefined) return '-'
  return Number(num).toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export const formatCurrency = (amount: number | string | null | undefined): string => {
  if (amount === null || amount === undefined) return '-'
  return `¥${formatNumber(amount, 2)}`
}

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

export const cn = (...classes: (string | undefined | false | null)[]): string => classes.filter(Boolean).join(' ')
