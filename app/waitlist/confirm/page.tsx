import type { Metadata } from "next";
import LegalShell from "../../components/LegalShell";
import ConfirmWaitlist from "./ConfirmWaitlist";

export const metadata: Metadata = {
  title: "Confirm · hoppin",
  robots: { index: false, follow: false },
};

/** Where the link in the confirmation email lands. */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token } = await searchParams;
  return (
    <LegalShell title="Waiting list" showUpdated={false}>
      <ConfirmWaitlist token={typeof token === "string" ? token : ""} />
    </LegalShell>
  );
}
