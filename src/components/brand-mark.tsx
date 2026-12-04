import Image from "next/image";

export function BrandMark({ size = "sm" }: { size?: "sm" | "lg" }) {
  const large = size === "lg";

  return (
    <div className={large ? "flex items-center gap-3.5" : "flex items-center gap-2"}>
      <Image
        src="/icons/icon-192x192.png"
        alt=""
        width={large ? 72 : 36}
        height={large ? 72 : 36}
        className={large ? "size-16 rounded-[22%]" : "size-9 rounded-[22%]"}
        priority={large}
      />
      <div>
        <p className={large ? "text-3xl leading-none font-semibold tracking-tight" : "text-sm leading-none font-semibold tracking-tight"}>
          <span className="text-[oklch(0.38_0.11_312)]">monito</span>
          <span className="bg-gradient-to-r from-[oklch(0.62_0.2_18)] to-[oklch(0.52_0.2_352)] bg-clip-text text-transparent">
            Love
          </span>
        </p>
        {large ? (
          <p className="mt-2 text-[0.68rem] font-medium tracking-[0.16em] text-muted-foreground uppercase">
            Suivi de santé mentale & bien-être
          </p>
        ) : null}
      </div>
    </div>
  );
}
