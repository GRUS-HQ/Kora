/**
 * Minimal i18n dictionary (alpha scope: pt-PT and en).
 * Locale is reactive; default pt-PT, persisted in localStorage.
 */
import { ref } from "vue";

export type Locale = "pt-PT" | "en";

const dict = {
	"pt-PT": {
		appName: "Kora",
		tagline: "Registo de saúde pessoal",
		dailyLog: "Registo diário",
		weight: "Peso",
		backfillHint: "Escolhe qualquer data — os dias em falta podem ser preenchidos depois.",
		saveError: "Não foi possível guardar. Tenta novamente.",
		loadError: "Não foi possível carregar os dados.",
		login: "Entrar",
		register: "Registar",
		email: "Email",
		password: "Palavra-passe",
		heightCm: "Altura (cm)",
		optional: "opcional",
		loginError: "Email ou palavra-passe inválidos.",
		registerError: "Não foi possível registar. Verifica os dados.",
		logout: "Sair",
		today: "Hoje",
		noLogToday: "Ainda não registaste nada hoje.",
		logDate: "Data",
		wakeTime: "Hora de acordar",
		sleepHours: "Sono (h)",
		waterMl: "Água (ml)",
		steps: "Passos",
		exerciseMin: "Exercício (min)",
		studyMin: "Estudo (min)",
		screenHours: "Ecrã (h)",
		junkIntake: "Comida/lixo industrial",
		notes: "Notas",
		save: "Guardar",
		saving: "A guardar…",
		saved: "Guardado.",
		latestWeight: "Peso mais recente",
		weightKg: "Peso (kg)",
		bmi: "IMC",
		addWeight: "Registar peso",
		stats: "Estatísticas",
		period7: "7 dias",
		period30: "30 dias",
		daysLogged: "Dias registados",
		avgSleep: "Média de sono",
		totalWater: "Água total",
		totalSteps: "Passos totais",
		totalExercise: "Exercício total",
		totalStudy: "Estudo total",
		totalScreen: "Ecrã total",
		junkDays: "Dias com junk",
		weightChange: "Variação de peso",
		transfer: "Importar / Exportar",
		exportJson: "Exportar JSON",
		exportAllCsv: "Exportar tudo (CSV)",
		exportData: "Exportar",
		importCsv: "Importar CSV",
		importing: "A importar…",
		refresh: "Atualizar",
		minWeight: "Peso mín.",
		maxWeight: "Peso máx.",
		avgWeight: "Peso médio",
		importDaily: "Importar daily_logs CSV",
		importWeight: "Importar weight_logs CSV",
		downloadTemplate: "Template CSV",
		importResult: "Importação concluída",
		imported: "importados",
		skipped: "ignorados",
		errors: "erros",
		language: "Idioma",
	},
	en: {
		appName: "Kora",
		tagline: "Personal health tracker",
		dailyLog: "Daily log",
		weight: "Weight",
		backfillHint: "Pick any date — missed days can be filled in later.",
		saveError: "Could not save. Please try again.",
		loadError: "Could not load data.",
		login: "Log in",
		register: "Sign up",
		email: "Email",
		password: "Password",
		heightCm: "Height (cm)",
		optional: "optional",
		loginError: "Invalid email or password.",
		registerError: "Registration failed. Check your details.",
		logout: "Log out",
		today: "Today",
		noLogToday: "Nothing logged today yet.",
		logDate: "Date",
		wakeTime: "Wake time",
		sleepHours: "Sleep (h)",
		waterMl: "Water (ml)",
		steps: "Steps",
		exerciseMin: "Exercise (min)",
		studyMin: "Study (min)",
		screenHours: "Screen (h)",
		junkIntake: "Junk food/drink",
		notes: "Notes",
		save: "Save",
		saving: "Saving…",
		saved: "Saved.",
		latestWeight: "Latest weight",
		weightKg: "Weight (kg)",
		bmi: "BMI",
		addWeight: "Log weight",
		stats: "Statistics",
		period7: "7 days",
		period30: "30 days",
		daysLogged: "Days logged",
		avgSleep: "Avg sleep",
		totalWater: "Total water",
		totalSteps: "Total steps",
		totalExercise: "Total exercise",
		totalStudy: "Total study",
		totalScreen: "Total screen",
		junkDays: "Junk days",
		weightChange: "Weight change",
		transfer: "Import / Export",
		exportJson: "Export JSON",
		exportAllCsv: "Export all (CSV)",
		exportData: "Export",
		importCsv: "Import CSV",
		importing: "Importing…",
		refresh: "Refresh",
		minWeight: "Min weight",
		maxWeight: "Max weight",
		avgWeight: "Avg weight",
		importDaily: "Import daily_logs CSV",
		importWeight: "Import weight_logs CSV",
		downloadTemplate: "CSV template",
		importResult: "Import finished",
		imported: "imported",
		skipped: "skipped",
		errors: "errors",
		language: "Language",
	},
} as const;

export type I18nKey = keyof (typeof dict)["pt-PT"];

const stored = localStorage.getItem("kora_locale") as Locale | null;
export const locale = ref<Locale>(stored === "en" ? "en" : "pt-PT");

function applyDocumentLang(): void {
	document.documentElement.lang = locale.value;
}
applyDocumentLang();

export function setLocale(l: Locale): void {
	locale.value = l;
	localStorage.setItem("kora_locale", l);
	applyDocumentLang();
}

export function t(key: I18nKey): string {
	return dict[locale.value][key] ?? key;
}
