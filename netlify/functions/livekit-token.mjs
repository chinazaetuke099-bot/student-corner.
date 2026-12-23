import { AccessToken, RoomServiceClient } from "livekit-server-sdk";

const ROOM_NAME = "student-corner-private-room";
const MAX_PARTICIPANTS = 6;

export default async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const {
      nickname,
      name,
      identity,
      accessCode,
      inviteCode,
      roomCode
    } = await request.json();

    const displayName = String(nickname || name || identity || "").trim();
    const suppliedCode = String(accessCode || inviteCode || roomCode || "");

    const url = process.env.LIVEKIT_URL;
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const correctCode = process.env.LIVEKIT_ROOM_ACCESS_CODE;

    if (!url || !apiKey || !apiSecret || !correctCode) {
      return Response.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
      );
    }

    if (!displayName || displayName.length > 30) {
      return Response.json(
        { error: "Enter a valid nickname." },
        { status: 400 }
      );
    }

    if (suppliedCode !== correctCode) {
      return Response.json(
        { error: "Incorrect room invitation code." },
        { status: 403 }
      );
    }

    const roomService = new RoomServiceClient(url, apiKey, apiSecret);

    let participants = [];

    try {
      participants = await roomService.listParticipants(ROOM_NAME);
    } catch {
      await roomService.createRoom({
        name: ROOM_NAME,
        maxParticipants: MAX_PARTICIPANTS
      });
    }

    if (participants.length >= MAX_PARTICIPANTS) {
      return Response.json(
        { error: "This room is full." },
        { status: 403 }
      );
    }

    const participantIdentity =
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const token = new AccessToken(apiKey, apiSecret, {
      identity: participantIdentity,
      name: displayName,
      ttl: "45m"
    });

    token.addGrant({
      roomJoin: true,
      room: ROOM_NAME,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true
    });

    return Response.json({
      token: await token.toJwt(),
      url,
      roomName: ROOM_NAME
    });

  } catch (error) {
    console.error("LiveKit token error:", error);

    return Response.json(
      { error: "Unable to join the video room." },
      { status: 500 }
    );
  }
};
