import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import SvgIcon from '@/components/core/base/SvgIcon'

export interface MenuItemType {
  key: string
  label: string
  icon?: string
  disabled?: boolean
  showLine?: boolean
  children?: MenuItemType[]
  [key: string]: any
}

interface MenuRightProps {
  menuItems: MenuItemType[]
  menuWidth?: number
  submenuWidth?: number
  itemHeight?: number
  boundaryDistance?: number
  menuPadding?: number
  itemPaddingX?: number
  borderRadius?: number
  animationDuration?: number
  onSelect?: (item: MenuItemType) => void
  onShow?: () => void
  onHide?: () => void
}

function MenuRight({
  menuItems,
  menuWidth = 120,
  submenuWidth = 150,
  itemHeight = 32,
  boundaryDistance = 10,
  menuPadding = 5,
  itemPaddingX = 6,
  borderRadius = 6,
  animationDuration = 100,
  onSelect,
  onShow,
  onHide,
}: MenuRightProps) {
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const calculateMenuHeight = (): number => {
    let totalHeight = menuPadding * 2
    menuItems.forEach((item) => {
      totalHeight += itemHeight
      if (item.showLine) {
        totalHeight += 10
      }
    })
    return totalHeight
  }

  const calculatePosition = (e: MouseEvent) => {
    const screenWidth = window.innerWidth
    const screenHeight = window.innerHeight
    const menuHeight = calculateMenuHeight()

    let x = e.clientX
    let y = e.clientY

    if (x + menuWidth > screenWidth - boundaryDistance) {
      x = Math.max(boundaryDistance, x - menuWidth)
    }

    if (y + menuHeight > screenHeight - boundaryDistance) {
      y = Math.max(boundaryDistance, screenHeight - menuHeight - boundaryDistance)
    }

    x = Math.max(boundaryDistance, Math.min(x, screenWidth - menuWidth - boundaryDistance))
    y = Math.max(boundaryDistance, Math.min(y, screenHeight - menuHeight - boundaryDistance))

    return { x, y }
  }

  const show = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const pos = calculatePosition(e)
    setPosition(pos)
    setVisible(true)
    onShow?.()
  }

  const hide = () => {
    setVisible(false)
    setHoveredItem(null)
    onHide?.()
  }

  const handleMenuClick = (item: MenuItemType) => {
    if (item.disabled) return
    onSelect?.(item)
    hide()
  }

  const handleDocumentClick = (e: MouseEvent) => {
    if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
      hide()
    }
  }

  const handleKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      hide()
    }
  }

  useEffect(() => {
    if (visible) {
      document.addEventListener('click', handleDocumentClick)
      document.addEventListener('keydown', handleKeydown)
    }
    return () => {
      document.removeEventListener('click', handleDocumentClick)
      document.removeEventListener('keydown', handleKeydown)
    }
  }, [visible])

  const menuStyle: React.CSSProperties = {
    position: 'fixed',
    left: position.x,
    top: position.y,
    zIndex: 2000,
    width: menuWidth,
    minWidth: menuWidth,
    borderRadius,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
    backgroundColor: 'white',
    padding: menuPadding,
    transition: `opacity ${animationDuration}ms ease-out, transform ${animationDuration}ms ease-out`,
    opacity: visible ? 1 : 0,
    transform: visible ? 'scale(1)' : 'scale(0.9)',
    transformOrigin: 'top left',
  }

  const menuItemStyle: React.CSSProperties = {
    height: itemHeight,
    padding: `0 ${itemPaddingX}px`,
    borderRadius: '4px',
    display: 'flex',
    alignItems: 'center',
    cursor: 'pointer',
    userSelect: 'none',
    fontSize: '12px',
    color: '#333',
    transition: 'background-color 150ms',
  }

  const submenuStyle: React.CSSProperties = {
    position: 'absolute',
    left: '100%',
    top: 0,
    minWidth: submenuWidth,
    borderRadius,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
    backgroundColor: 'white',
    padding: `${menuPadding}px 0`,
    zIndex: 2001,
    display: hoveredItem ? 'block' : 'none',
  }

  const menuContent = (
    <div
      ref={menuRef}
      style={menuStyle}
      onMouseEnter={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {menuItems.map((item) => (
          <li
            key={item.key}
            style={{
              ...menuItemStyle,
              opacity: item.disabled ? 0.5 : 1,
              cursor: item.disabled ? 'not-allowed' : 'pointer',
              marginBottom: item.showLine ? '10px' : 0,
              position: 'relative',
            }}
            onMouseEnter={() => setHoveredItem(item.key)}
            onMouseLeave={() => setHoveredItem(null)}
            onClick={() => handleMenuClick(item)}
          >
            {item.icon && <SvgIcon icon={item.icon} className="mr-2" size={16} />}
            <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{item.label}</span>
            {item.children && (
              <SvgIcon icon="ri:arrow-right-s-line" className="ml-auto" size={16} />
            )}
            {item.showLine && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: '-5px',
                  left: 0,
                  height: '1px',
                  backgroundColor: '#e5e7eb',
                }}
              />
            )}
            {item.children && hoveredItem === item.key && (
              <ul style={submenuStyle}>
                {item.children.map((child) => (
                  <li
                    key={child.key}
                    style={{
                      ...menuItemStyle,
                      margin: `0 ${menuPadding}px`,
                      opacity: child.disabled ? 0.5 : 1,
                      cursor: child.disabled ? 'not-allowed' : 'pointer',
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleMenuClick(child)
                    }}
                  >
                    {child.icon && <SvgIcon icon={child.icon} className="mr-2" size={16} />}
                    <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{child.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  )

  return {
    show,
    hide,
    visible,
    MenuPortal: visible ? createPortal(menuContent, document.body) : null,
  }
}

export default MenuRight
