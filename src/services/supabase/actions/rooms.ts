"use server"

import z from "zod"
import { createRoomSchema } from "../schemas/rooms"
import { getCurrentUser } from "../lib/getCurrentUser"
import { createAdminClient } from "../server"
import { redirect } from "next/navigation"
import { ensureUserProfile } from "../lib/ensureUserProfile"

export async function createRoom(unsafeData: z.infer<typeof createRoomSchema>) {
  const { success, data } = createRoomSchema.safeParse(unsafeData)

  if (!success) {
    return { error: true, message: "Invalid room data" }
  }

  const user = await getCurrentUser()
  if (user == null) {
    return { error: true, message: "User not authenticated" }
  }

  const profileResult = await ensureUserProfile(user)
  if (profileResult.error) {
    return { error: true, message: profileResult.message }
  }

  const supabase = await createAdminClient()

  const { data: room, error: roomError } = await supabase
    .from("chat_room")
    .insert({
      name: data.name,
      is_public: data.isPublic,
      created_by: user.id,
    })
    .select("id")
    .single()

  if (roomError || room == null) {
    return { error: true, message: roomError?.message ?? "Failed to create room" }
  }

  const { error: membershipError } = await supabase
    .from("chat_room_member")
    .insert({ chat_room_id: room.id, member_id: user.id })

  if (membershipError) {
    console.error(membershipError)
    return {
      error: true,
      message: membershipError.message ?? "Failed to add user to room",
    }
  }

  redirect(`/rooms/${room.id}`)
}

export async function addUserToRoom({
  roomId,
  userId,
}: {
  roomId: string
  userId: string
}) {
  const currentUser = await getCurrentUser()
  if (currentUser == null) {
    return { error: true, message: "User not authenticated" }
  }

  const supabase = await createAdminClient()

  const { data: roomMembership, error: roomMembershipError } = await supabase
    .from("chat_room_member")
    .select("member_id")
    .eq("chat_room_id", roomId)
    .eq("member_id", currentUser.id)
    .single()

  if (roomMembershipError || !roomMembership) {
    return { error: true, message: "Current user is not a member of the room" }
  }

  const { data: userProfile } = await supabase
    .from("user_profile")
    .select("id")
    .eq("id", userId)
    .single()

  if (userProfile == null) {
    return { error: true, message: "User not found" }
  }

  const { data: existingMembership } = await supabase
    .from("chat_room_member")
    .select("member_id")
    .eq("chat_room_id", roomId)
    .eq("member_id", userProfile.id)
    .single()

  if (existingMembership) {
    return { error: true, message: "User is already a member of the room" }
  }

  const { error: insertError } = await supabase
    .from("chat_room_member")
    .insert({ chat_room_id: roomId, member_id: userProfile.id })

  if (insertError) {
    return { error: true, message: "Failed to add user to room" }
  }

  return { error: false, message: "User added to room successfully" }
}

export async function deleteRoom({ roomId }: { roomId: string }) {
  const currentUser = await getCurrentUser()
  if (currentUser == null) {
    return { error: true, message: "User not authenticated" }
  }

  const supabase = await createAdminClient()

  const { data: room, error: roomError } = await supabase
    .from("chat_room")
    .select("id, created_by")
    .eq("id", roomId)
    .single()

  if (roomError || room == null) {
    return { error: true, message: "Room not found" }
  }

  if (room.created_by !== currentUser.id) {
    return {
      error: true,
      message: "Only the room creator can delete this room",
    }
  }

  const { error: messageDeleteError } = await supabase
    .from("message")
    .delete()
    .eq("chat_room_id", roomId)

  if (messageDeleteError) {
    return { error: true, message: "Failed to delete room messages" }
  }

  const { error: memberDeleteError } = await supabase
    .from("chat_room_member")
    .delete()
    .eq("chat_room_id", roomId)

  if (memberDeleteError) {
    return { error: true, message: "Failed to delete room members" }
  }

  const { error: roomDeleteError } = await supabase
    .from("chat_room")
    .delete()
    .eq("id", roomId)

  if (roomDeleteError) {
    return { error: true, message: "Failed to delete room" }
  }

  return { error: false }
}