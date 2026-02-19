"use client";

import React from "react";
import styles from "./PageTransition.module.css";

export function PageTransition({ children }: { children: React.ReactNode }) {
  return <div className={styles.wrapper}>{children}</div>;
}
