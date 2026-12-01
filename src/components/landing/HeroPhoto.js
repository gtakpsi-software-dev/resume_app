import styles from "./landing.module.css";

export default function HeroPhoto() {
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 h-[64svh] overflow-hidden lg:h-full">
      <picture className={`absolute inset-0 block ${styles.drift}`}>
        <source media="(min-width: 1024px)" type="image/webp" srcSet="/landing/tower-wide.webp" />
        <source media="(min-width: 1024px)" srcSet="/landing/tower-wide.jpg" />
        <source type="image/webp" srcSet="/landing/tower-phone.webp" />
        <img
          src="/landing/tower-phone.jpg"
          alt=""
          width={1100}
          height={1150}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover object-bottom sm:object-top lg:object-[50%_35%]"
        />
      </picture>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,31,58,0.4)_0%,rgba(0,31,58,0)_16%,rgba(0,31,58,0)_58%,rgba(0,31,58,0.88)_86%,var(--color-navy-deep)_100%)] lg:bg-[linear-gradient(180deg,rgba(0,31,58,0.45)_0%,rgba(0,31,58,0)_18%,rgba(0,31,58,0.1)_45%,rgba(0,31,58,0.8)_72%,var(--color-navy-deep)_100%)]" />
    </div>
  );
}
