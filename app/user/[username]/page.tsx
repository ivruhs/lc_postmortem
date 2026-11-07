import { redirect } from "next/navigation";

export default async function UserPage({ params }: { params: Promise<{ username: string }> }) {
  redirect(`/user/${(await params).username}/history`);
}
