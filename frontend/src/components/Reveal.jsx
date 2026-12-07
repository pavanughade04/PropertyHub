import { motion, useReducedMotion } from "framer-motion";

export default function Reveal({
  children,
  className,
  delay = 0,
  direction = "up",
  ...props
}) {
  const reduceMotion = useReducedMotion();
  const offset = direction === "left" ? -18 : direction === "right" ? 18 : 20;

  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: direction === "up" ? offset : 0, x: direction === "up" ? 0 : offset }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
      {...props}
    >
      {children}
    </motion.div>
  );
}
