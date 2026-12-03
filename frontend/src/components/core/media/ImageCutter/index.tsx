import { useState, useCallback } from 'react'
import Cropper from 'react-easy-crop'
import type { Area } from 'react-easy-crop'

interface ImageCutterProps {
  imageUrl?: string
  onCropComplete?: (croppedImageUrl: string) => void
  aspectRatio?: number
  cropShape?: 'rect' | 'round'
  showGrid?: boolean
  className?: string
  style?: React.CSSProperties
}

function ImageCutter({
  imageUrl,
  onCropComplete,
  aspectRatio = 1,
  cropShape = 'rect',
  showGrid = true,
  className = '',
  style,
}: ImageCutterProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)

  const onCropChange = useCallback((crop: any) => {
    setCrop(crop)
  }, [])

  const onZoomChange = useCallback((zoom: number) => {
    setZoom(zoom)
  }, [])

  const onCropCompleteHandler = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
    if (imageUrl && croppedAreaPixels) {
      createCroppedImage(imageUrl, croppedAreaPixels)
    }
  }, [imageUrl])

  const createCroppedImage = useCallback(async (imageSrc: string, pixelCrop: Area) => {
    const image = new Image()
    image.src = imageSrc
    
    await new Promise((resolve) => {
      image.onload = resolve
    })

    const canvas = document.createElement('canvas')
    canvas.width = pixelCrop.width
    canvas.height = pixelCrop.height

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(
      image,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      pixelCrop.width,
      pixelCrop.height
    )

    const croppedImageUrl = canvas.toDataURL('image/png')
    onCropComplete?.(croppedImageUrl)
  }, [onCropComplete])

  if (!imageUrl) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 ${className}`} style={{ minHeight: '400px', ...style }}>
        <div className="text-gray-500">请选择图片</div>
      </div>
    )
  }

  return (
    <div className={`image-cutter-container ${className}`} style={style}>
      <div className="relative" style={{ minHeight: '400px' }}>
        <Cropper
          image={imageUrl}
          crop={crop}
          zoom={zoom}
          aspect={aspectRatio}
          cropShape={cropShape}
          showGrid={showGrid}
          onCropChange={onCropChange}
          onZoomChange={onZoomChange}
          onCropComplete={onCropCompleteHandler}
        />
      </div>
      <div className="mt-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">缩放</label>
        <input
          type="range"
          min={1}
          max={3}
          step={0.1}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full"
        />
      </div>
    </div>
  )
}

export default ImageCutter
