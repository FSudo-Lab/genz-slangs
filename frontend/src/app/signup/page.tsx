import type { Metadata } from "next";
import AuthExperience from "@/components/AuthExperience";

export const metadata: Metadata = { title: "Sign up · Gen Archives" };

export default function SignupPage() {
  return <AuthExperience initialMode="signup" />;
}
