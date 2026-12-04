import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "@/app/login/login-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Connexion",
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-start px-5 pt-[max(3rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] sm:justify-center">
      <Card>
        <CardHeader className="items-center text-center">
          <Image
            src="/icons/icon-192x192.png"
            alt=""
            width={80}
            height={80}
            className="size-20 rounded-3xl"
            priority
          />
          <h1 className="text-2xl font-semibold tracking-tight">MonitoLove</h1>
          <CardDescription>Un espace calme, rien que pour vous.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
