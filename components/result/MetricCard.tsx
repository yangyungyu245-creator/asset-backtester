type MetricCardProps = {
  label: string;
  value: string;
  helper: string;
  tone?: "default" | "positive" | "negative";
  featured?: boolean;
  index?: number;
};

export function MetricCard({
  label,
  value,
  helper,
  tone = "default",
  featured = false,
  index = 0,
}: MetricCardProps) {
  const valueColor =
    tone === "positive"
      ? "text-up"
      : tone === "negative"
        ? "text-down"
        : "text-primary";

  return (
    <article
      className={`animate-[fadeIn_320ms_ease-out_both] rounded-none border border-border-strong p-5 transition duration-200 ${
        featured ? "surface col-span-2 shadow-medium lg:col-span-2" : "bg-card"
      }`}
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <p className="text-[12px] font-medium text-secondary">
        {label}
      </p>
      <p
        className={`mt-3 font-semibold leading-none tracking-[-0.03em] tabular-nums ${valueColor} ${
          featured ? "text-[36px] md:text-[48px]" : "text-[24px] md:text-[28px]"
        }`}
      >
        {value}
      </p>
      <p className="mt-3 min-h-5 text-[12px] leading-5 text-secondary">
        {helper}
      </p>
    </article>
  );
}
