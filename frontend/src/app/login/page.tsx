import type { Metadata } from "next";
import AuthExperience from "@/components/AuthExperience";

export const metadata: Metadata = { title: "Log in · Gen Archives" };

export default function LoginPage() {
  return <AuthExperience initialMode="login" />;
}
