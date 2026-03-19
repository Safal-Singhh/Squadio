import type { User } from "@supabase/supabase-js"
import { createAdminClient } from "../server"

function getDisplayName(user: User) {
  const fullName = user.user_metadata?.full_name
  if (typeof fullName === "string" && fullName.trim()) return fullName.trim()

  const name = user.user_metadata?.name
  if (typeof name === "string" && name.trim()) return name.trim()

  if (user.email && user.email.includes("@")) {
    const [localPart] = user.email.split("@")
    if (localPart.trim()) return localPart.trim()
  }

  return "User"
}

function getImageUrl(user: User) {
  const avatar = user.user_metadata?.avatar_url
  if (typeof avatar === "string" && avatar.trim()) return avatar.trim()

  const picture = user.user_metadata?.picture
  if (typeof picture === "string" && picture.trim()) return picture.trim()

  return null
}

export async function ensureUserProfile(user: User) {
  const supabase = await createAdminClient()

  const { error } = await supabase.from("user_profile").upsert(
    {
      id: user.id,
      name: getDisplayName(user),
      image_url: getImageUrl(user),
    },
    { onConflict: "id" }
  )

  if (error) {
    return { error: true as const, message: "Failed to ensure user profile" }
  }

  return { error: false as const }
}