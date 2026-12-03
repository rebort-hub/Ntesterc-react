import SvgIcon from '@/components/core/base/SvgIcon'

interface ResultProps {
  type: 'success' | 'fail'
  title: string
  message: string
  iconCode: string
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
  buttons?: React.ReactNode
}

function Result({ type, title, message, iconCode, className = '', style, children, buttons }: ResultProps) {
  const iconBgColor = type === 'success' ? '#19BE6B' : '#ED4014'

  return (
    <div className={`page-content box-border px-20 py-3.5 text-center max-md:px-5 ${className} ${type}`} style={style}>
      <SvgIcon
        icon={iconCode}
        className="icon size-22 p-2 mt-16 block rounded-full text-white"
        style={{ backgroundColor: iconBgColor }}
        size={32}
      />
      <h1 className="title mt-8 text-3xl font-medium text-gray-900 max-md:mt-2.5 max-md:text-2xl">
        {title}
      </h1>
      <p className="msg mt-5 text-base text-gray-600">{message}</p>
      <div className="res mt-7.5 rounded bg-gray-200/80 dark:bg-gray-300/40 px-7.5 py-5.5 text-left max-md:px-7.5 max-md:py-2.5">
        {children}
      </div>
      <div className="btn-group mt-12.5">
        {buttons}
      </div>
    </div>
  )
}

export default Result
