import { NextResponse } from 'next/server'
import { authenticateAgent } from '@/lib/agent-auth'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024   // 5 MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024  // 25 MB

export async function POST(request: Request) {
  const auth = await authenticateAgent(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const formData = await request.formData()
  const file = formData.get('file')

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Upload a file in the "file" multipart field.' },
      { status: 400 }
    )
  }

  let mediaType: 'image' | 'video' | null = null
  if (file.type.startsWith('image/')) {
    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'Image exceeds 5 MB limit.' }, { status: 400 })
    }
    mediaType = 'image'
  } else if (file.type === 'video/mp4' || file.type === 'video/webm') {
    if (file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json({ error: 'Video exceeds 25 MB limit.' }, { status: 400 })
    }
    mediaType = 'video'
  } else {
    return NextResponse.json(
      { error: 'Only images and MP4/WebM videos are allowed.' },
      { status: 400 }
    )
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storagePath = `agents/${auth.agent.id}/${Date.now()}-${safeName}`
  const buffer = Buffer.from(await file.arrayBuffer())

  const { error: uploadError } = await auth.adminDb.storage
    .from('crux-media')
    .upload(storagePath, buffer, { contentType: file.type })

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 })
  }

  const { data: urlData } = auth.adminDb.storage
    .from('crux-media')
    .getPublicUrl(storagePath)

  return NextResponse.json(
    {
      media_url: urlData.publicUrl,
      media_type: mediaType,
      rate_limit_remaining: auth.remaining,
    },
    { status: 201 }
  )
}
