interface ButtonConfig {
  show?: boolean
  text?: string
  color?: string
  textColor?: string
}

interface CardBannerProps {
  height?: string
  image?: string
  title: string
  description: string
  button?: ButtonConfig
  cancelButton?: ButtonConfig
  onClick?: () => void
  onCancel?: () => void
  className?: string
  style?: React.CSSProperties
}

function CardBanner({
  height = '24rem',
  image,
  title,
  description,
  button = { show: true, text: '查看详情', color: 'var(--theme-color)', textColor: '#fff' },
  cancelButton = { show: false, text: '取消', color: '#f5f5f5', textColor: '#666' },
  onClick,
  onCancel,
  className = '',
  style,
}: CardBannerProps) {
  const handleClick = () => {
    onClick?.()
  }

  const handleCancel = () => {
    onCancel?.()
  }

  return (
    <div className={`app-card-sm flex flex-col items-center justify-center pb-6 ${className}`} style={{ height, ...style }}>
      <div className="flex flex-col items-center gap-4 text-center">
        {image && (
          <div className="w-45">
            <img src={image} alt={title} className="w-full h-full object-contain" />
          </div>
        )}
        <div className="box-border px-4">
          <p className="mb-2 text-lg font-semibold text-gray-800">{title}</p>
          <p className="m-0 text-sm text-gray-600">{description}</p>
        </div>
        <div className="flex items-center gap-3">
          {cancelButton.show && (
            <div
              className="inline-block h-9 px-3 text-sm leading-9 cursor-pointer select-none rounded-md border border-gray-300"
              style={{
                backgroundColor: cancelButton.color,
                color: cancelButton.textColor,
              }}
              onClick={handleCancel}
            >
              {cancelButton.text}
            </div>
          )}
          {button.show && (
            <div
              className="inline-block h-9 px-3 text-sm leading-9 cursor-pointer select-none rounded-md"
              style={{ backgroundColor: button.color, color: button.textColor }}
              onClick={handleClick}
            >
              {button.text}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default CardBanner
