// Types et outils « Finances & abonnements » (les données viennent de l'API)
import { day } from "@/utils/dates";

/** 150000 → « 150 000 FCFA » (espaces simples : rendu identique sur Android et iOS) */
export const fcfa = (n: number) =>
  `${Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`;

/* ---------- Frais ---------- */

export type Frais = {
  id: string;
  libelle: string;
  montant: number;
  cible: string; // à qui s'applique le frais
  echeance: Date;
  obligatoire: boolean;
};

export const FRAIS: Frais[] = [];

/* ---------- Créances : ce que chaque élève doit sur les frais obligatoires ---------- */

export type Creance = {
  id: string;
  eleve: string;
  school: string;
  frais: string;
  montant: number;
  paye: number;
  echeance: Date;
};

export const CREANCES: Creance[] = [];

export const reste = (c: Creance) => c.montant - c.paye;
export const enRetard = (c: Creance, today = day(new Date())) =>
  reste(c) > 0 && c.echeance < today;

/* ---------- Paiements : les sommes déjà versées sur les créances ---------- */

export type Paiement = {
  id: string;
  reference: string;
  eleve: string;
  school: string;
  frais: string;
  montant: number;
  date: Date;
  mode: "Espèces" | "Mobile Money" | "Virement" | "Chèque";
};

export const PAIEMENTS: Paiement[] = [];

/* ---------- Plans et abonnements des établissements à NAFEMA ---------- */

export type Plan = {
  id: string;
  name: string;
  prixMensuel: number;
  maxEleves: number | null; // null : illimité
  modules: string[];
};

export const PLANS: Plan[] = [];

export type Abonnement = {
  id: string;
  school: string;
  planId: string;
  debut: Date;
  fin: Date;
};

export const ABONNEMENTS: Abonnement[] = [];

export const planOf = (a: Abonnement) => PLANS.find((p) => p.id === a.planId);
export const abonnementActif = (a: Abonnement, today = day(new Date())) =>
  a.debut <= today && a.fin >= today;
