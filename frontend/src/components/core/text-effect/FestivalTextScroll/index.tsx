interface FestivalTextScrollProps {
  showFestivalText?: boolean
  festivalData?: {
    scrollText?: string
  }
  onClose?: () => void
  className?: string
  style?: React.CSSProperties
}

function FestivalTextScroll({
  showFestivalText = false,
  festivalData,
  onClose,
  style,
}: FestivalTextScrollProps) {
  const handleClose = () => {
    onClose?.()
  }

  if (!showFestivalText || !festivalData?.scrollText) {
    return null
  }

  return (
    <div
      className="overflow-hidden transition-[height] duration-600 ease-in-out"
      style={{
        height: showFestivalText ? '48px' : '0',
        ...style,
      }}
    >
      <div
        style={{ marginBottom: '12px' }}
      >
        {festivalData.scrollText}
        <button onClick={handleClose}>关闭</button>
      </div>
    </div>
  )
}

export default FestivalTextScroll
