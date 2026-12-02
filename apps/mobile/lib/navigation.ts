export function getAnimalDetailPath(animalId: string): `/animal/${string}` {
  return `/animal/${encodeURIComponent(animalId)}`;
}

export function getLostFoundDetailPath(postId: string): `/lost-found/${string}` {
  return `/lost-found/${encodeURIComponent(postId)}`;
}

export function getAppointmentRequestPath(providerId: string): `/appointments/new?providerId=${string}` {
  return `/appointments/new?providerId=${encodeURIComponent(providerId)}`;
}

export function getConversationPath(conversationId: string): `/messages/${string}` {
  return `/messages/${encodeURIComponent(conversationId)}`;
}

export function getNewAnimalPath(): '/animal/new' {
  return '/animal/new';
}
