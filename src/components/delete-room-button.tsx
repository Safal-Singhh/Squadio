"use client"

import { useRouter } from "next/navigation"
import { ComponentProps } from "react"
import { ActionButton } from "./ui/action-button"
import { deleteRoom } from "@/services/supabase/actions/rooms"

export function DeleteRoomButton({
  roomId,
  redirectTo,
  children,
  ...props
}: Omit<ComponentProps<typeof ActionButton>, "action"> & {
  roomId: string
  redirectTo?: string
}) {
  const router = useRouter()

  async function handleDelete() {
    const result = await deleteRoom({ roomId })

    if (!result.error) {
      if (redirectTo != null) {
        router.push(redirectTo)
      } else {
        router.refresh()
      }
    }

    return result
  }

  return (
    <ActionButton
      {...props}
      action={handleDelete}
      requireAreYouSure
      areYouSureDescription="This will permanently delete the room and all messages."
    >
      {children}
    </ActionButton>
  )
}