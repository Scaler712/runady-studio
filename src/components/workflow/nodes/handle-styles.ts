import type React from 'react';
import type { NodeDataType } from '@/lib/workflows/types';

// ---------------------------------------------------------------------------
// handles:
// - Unconnected: hollow circle (transparent bg, subtle border)
// - Connected: FILLED colored dot matching the data type
// - Labels positioned to the LEFT of the dot, text right-aligned
// ---------------------------------------------------------------------------

// Unconnected handle — hollow circle, 12px ()
export const HANDLE_CLASS =
  '!w-[12px] !h-[12px] !rounded-full !bg-transparent !border-[1.5px] !border-[#555] hover:!border-[#888] transition-all !cursor-crosshair !z-20';

export const HANDLE_ICON_CLASS = HANDLE_CLASS;

// Required-empty — hollow with subtle border, 12px
export const HANDLE_REQUIRED_CLASS =
  '!w-[12px] !h-[12px] !rounded-full !bg-transparent !border-[1.5px] !border-[#666] hover:!border-[#888] transition-all !cursor-crosshair !z-20';

// Connected handle — FILLED colored dot, 12px
const CONNECTED_CLASS =
  '!w-[12px] !h-[12px] !rounded-full !border-0 transition-all !cursor-crosshair !z-20';

// Base handle style — offset applied via CSS based on position
export const HANDLE_STYLE: React.CSSProperties = {};

// Data-type colors for filled connected dots and labels
const TYPE_COLORS: Record<NodeDataType, string> = {
  text:  '#eab308', // yellow
  image: '#22c55e', // green
  video: '#3b82f6', // blue
  audio: '#a855f7', // purple
  any:   '#888888', // gray
};

/**
 * Get the CSS class for a handle based on connection state.
 * Connected = filled colored dot. Unconnected = hollow circle.
 */
export function getSlotHandleClass(
  _primaryType: NodeDataType,
  isConnected: boolean,
  isRequired: boolean,
): string {
  if (isConnected) return CONNECTED_CLASS;
  if (!isConnected && isRequired) return HANDLE_REQUIRED_CLASS;
  return HANDLE_CLASS;
}

/**
 * Get inline style for connected handles — fills with type color.
 */
export function getHandleColorStyle(dataType: NodeDataType, isConnected: boolean = false): React.CSSProperties {
  if (!isConnected) return {};
  return { backgroundColor: TYPE_COLORS[dataType] || TYPE_COLORS.any };
}

/**
 * Get the label color — matches handle color when connected, muted when not.
 */
export function getHandleLabelColor(dataType: NodeDataType, isConnected: boolean): string {
  if (!isConnected) return '#666';
  return TYPE_COLORS[dataType] || '#888';
}
