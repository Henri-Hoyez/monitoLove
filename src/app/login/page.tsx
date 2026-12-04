import type { Metadata } from "next";
import { LoginForm } from "@/app/login/login-form";
import { BrandMark } from "@/components/brand-mark";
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
          <div className="flex justify-center">
            <BrandMark size="lg" />
          </div>
          <h1 className="sr-only">MonitoLove</h1>
          <CardDescription>Un espace calme, rien que pour vous.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
