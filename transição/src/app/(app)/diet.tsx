import { Columns } from "@/components/responsive";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  addMeal,
  addWaterMl,
  deleteMeal,
  getTodayHydration,
  getTodayMeals,
  getTodayNutrition,
  getTodayString,
  updateDietSettings,
  type DietSettings,
  type FoodItem,
  type Meal,
} from "@/lib/store";
import { calculateMacrosForQuantity, searchFoods, type FoodSearchResult } from "@/lib/foodApi";
import { generateId } from "@/store/utils";
import { notifyError, notifyInfo, notifySuccess, notifyWarning } from "@/lib/notifications";
import { useStore } from "@/hooks/useStore";
import { ProGate } from "@/components/ProGate";
import { Button, Card, HeroCard, Input, Marginalia, ProgressBar, Screen, Segmented, Sheet, Txt } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { useNewParam } from "@/hooks/useNewParam";
import { longDate } from "@/components/rows";
import { fonts, resolveColor, useTheme } from "@/theme";

// Mesmos tipos de refeição de pages/Diet.tsx.
const MEAL_TYPES = {
  breakfast: { label: "Café da manhã", icon: "cafe-outline", color: "var(--accent)" },
  lunch: { label: "Almoço", icon: "restaurant-outline", color: "#5fd0a3" },
  dinner: { label: "Jantar", icon: "moon-outline", color: "var(--primary)" },
  snack: { label: "Lanche", icon: "nutrition-outline", color: "#e06a50" },
} as const;
type MealType = keyof typeof MEAL_TYPES;

const WATER_COLOR = "#9fe3c6";

export default function DietScreen() {
  return (
    <ProGate section="diet">
      <Diet />
    </ProGate>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

const num = (value: string) => parseFloat(value.replace(",", "."));

// Refeição mais provável para o horário atual (atalho "Refeição" do botão +).
function mealForNow(): MealType {
  const h = new Date().getHours();
  if (h < 10) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 18) return "snack";
  return "dinner";
}

// Porta de pages/Diet.tsx.
function Diet() {
  const theme = useTheme();
  const data = useStore();
  const [addFor, setAddFor] = useState<MealType | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showWater, setShowWater] = useState(false);
  useNewParam(() => setAddFor(mealForNow()));

  const nutrition = getTodayNutrition();
  const hydration = getTodayHydration();
  const meals = getTodayMeals();
  const settings = data.diet.settings;
  const calPercent = (nutrition.calories / Math.max(1, settings.dailyCalorieGoal)) * 100;
  const remaining = Math.round(settings.dailyCalorieGoal - nutrition.calories);

  const rings = [
    { label: "Proteína", value: nutrition.protein, goal: settings.proteinGoal, color: theme.success },
    { label: "Carboidratos", value: nutrition.carbs, goal: settings.carbsGoal, color: "#9fe3c6" },
    { label: "Gordura", value: nutrition.fat, goal: settings.fatGoal, color: theme.pink },
  ];

  const removeMeal = (meal: Meal) =>
    confirm({
      title: "Excluir refeição",
      message: `Excluir esta refeição (${meal.totalCalories} kcal)? Ela deixa de contar nas calorias de hoje.`,
      confirmLabel: "Excluir refeição",
      danger: true,
      onConfirm: async () => {
        await deleteMeal(meal.id);
        notifySuccess("Refeição removida");
      },
    });

  return (
    <Screen>
      <Columns ratio={[1, 1]} gap={28}>
      <View style={{ gap: 16 }}>
      <HeroCard>
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="caption" color={theme.inkMuted}>
              {greeting()}, {data.user.name || "Usuário"} · {longDate()}
            </Txt>
            <Txt style={{ fontFamily: fonts.display, fontSize: 38 }} color={theme.ink}>
              {Math.abs(remaining).toLocaleString("pt-BR")}
            </Txt>
            <Txt variant="label" color={theme.inkMuted}>
              {remaining >= 0 ? "kcal restantes" : "kcal acima da meta"} · meta {settings.dailyCalorieGoal.toLocaleString("pt-BR")}
            </Txt>
          </View>
          <Pressable
            onPress={() => setShowSettings(true)}
            accessibilityLabel="Ajustar metas de dieta"
            style={{ width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.heroBorder }}
          >
            <Ionicons name="settings-outline" size={20} color={theme.ink} />
          </Pressable>
        </View>
        <ProgressBar percent={calPercent} height={8} color={nutrition.calories > settings.dailyCalorieGoal ? theme.danger : theme.primary} />
        <View style={{ flexDirection: "row", gap: 12 }}>
          {rings.slice(0, 3).map(r => (
            <View key={r.label} style={{ flex: 1, gap: 6 }}>
              <Txt variant="caption" color={theme.inkMuted}>
                {r.label}
              </Txt>
              <Txt variant="label" color={theme.ink} style={{ fontFamily: fonts.bodyBold }}>
                {Math.round(r.value)} / {r.goal} g
              </Txt>
              <ProgressBar percent={(r.value / Math.max(1, r.goal)) * 100} height={5} color={r.color} />
            </View>
          ))}
        </View>
      </HeroCard>

      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Ionicons name="water-outline" size={22} color={theme.primaryInk} />
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1 }} color={theme.primaryInk}>
            HIDRATAÇÃO
          </Txt>
          <Txt variant="label" muted>
            {hydration.cupsConsumed} / {hydration.goal} mL
          </Txt>
        </View>
        <Pressable
          onPress={() => {
            void addWaterMl(250);
            notifySuccess("250 mL de água adicionado!");
          }}
          accessibilityLabel="Adicionar 250 mL de água"
          style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: theme.primarySolid }}
        >
          <Ionicons name="add" size={18} color="#fff" />
          <Txt variant="label" color="#fff" style={{ fontFamily: fonts.bodyBold }}>
            250 mL
          </Txt>
        </Pressable>
        <Pressable
          onPress={() => setShowWater(true)}
          accessibilityLabel="Registrar outra quantidade de água"
          style={{ width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.border }}
        >
          <Ionicons name="options-outline" size={20} color={theme.inkMuted} />
        </Pressable>
      </Card>

      </View>
      <View style={{ gap: 16 }}>
      <Marginalia index="12">Refeições</Marginalia>
      {(Object.keys(MEAL_TYPES) as MealType[]).map(type => {
        const config = MEAL_TYPES[type];
        const color = resolveColor(config.color, theme);
        const ofType = meals.filter(m => m.type === type);
        return (
          <View key={type} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Ionicons name={config.icon} size={20} color={color} />
              <Txt variant="h3" color={color} style={{ flex: 1 }}>
                {config.label}
              </Txt>
              <Pressable
                onPress={() => setAddFor(type)}
                accessibilityLabel={`Adicionar ${config.label}`}
                style={{ width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: `${color}55`, backgroundColor: `${color}22` }}
              >
                <Ionicons name="add" size={20} color={color} />
              </Pressable>
            </View>
            {ofType.length > 0 ? (
              ofType.map(meal => <MealCard key={meal.id} meal={meal} color={color} label={config.label} onDelete={() => removeMeal(meal)} />)
            ) : (
              <View style={{ alignItems: "center", padding: 20, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: theme.border }}>
                <Txt variant="caption" muted>
                  Nenhuma refeição registrada
                </Txt>
              </View>
            )}
          </View>
        );
      })}
      </View>
      </Columns>

      <AddFoodSheet type={addFor} onClose={() => setAddFor(null)} />
      <DietSettingsSheet key={showSettings ? "open" : "closed"} visible={showSettings} settings={settings} onClose={() => setShowSettings(false)} />
      <WaterSheet visible={showWater} onClose={() => setShowWater(false)} currentMl={hydration.cupsConsumed} goalMl={hydration.goal} />
    </Screen>
  );
}

function MealCard({ meal, color, label, onDelete }: { meal: Meal; color: string; label: string; onDelete: () => void }) {
  const theme = useTheme();
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ width: 18, height: 2, backgroundColor: color, opacity: 0.8 }} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong" color={color}>
            {label}
          </Txt>
          <Txt variant="caption" muted>
            {new Date(meal.timestamp).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
          </Txt>
        </View>
        <Pressable
          onPress={onDelete}
          accessibilityLabel="Remover refeição"
          style={{ width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: `${theme.danger}1a` }}
        >
          <Ionicons name="trash-outline" size={16} color={theme.danger} />
        </Pressable>
      </View>
      {meal.foods.map(food => (
        <View key={food.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
            {food.name}
            {Number.isFinite(food.quantity) ? ` (${food.quantity}${food.unit})` : ""}
          </Txt>
          <Txt variant="caption" color={color} style={{ fontFamily: fonts.bodyBold }}>
            {food.calories} kcal
          </Txt>
        </View>
      ))}
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.border }}>
        <Txt variant="caption" muted style={{ fontFamily: fonts.bodySemi }}>
          Total:
        </Txt>
        <Txt variant="caption" color={color} style={{ fontFamily: fonts.bodySemi, flexShrink: 1, textAlign: "right" }}>
          {meal.totalCalories} kcal • P: {meal.totalProtein}g • C: {meal.totalCarbs}g • G: {meal.totalFat}g
        </Txt>
      </View>
    </Card>
  );
}

// AddFoodModal do web: nome com sugestões, "Calcular", campos manuais e lista de alimentos.
function AddFoodSheet({ type, onClose }: { type: MealType | null; onClose: () => void }) {
  const theme = useTheme();
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [foodName, setFoodName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [suggestions, setSuggestions] = useState<FoodSearchResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const typingRef = useRef(true);
  // Alimento escolhido na busca: enquanto existir, mudar a quantidade recalcula calorias e macros.
  // Editar um valor à mão (ou o nome) solta o vínculo para não sobrescrever o que a pessoa digitou.
  const [picked, setPicked] = useState<FoodSearchResult | null>(null);

  // Fechar o pop-up limpa tudo (antes a lista de alimentos reaparecia em outra refeição).
  const reset = () => {
    setFoods([]);
    setFoodName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setQuantity("100");
    setSuggestions([]);
    setShowSuggestions(false);
    setPicked(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  // Trocar a quantidade recalcula calorias e macros do alimento escolhido.
  const changeQuantity = (text: string) => {
    setQuantity(text);
    const q = num(text);
    if (!picked || !(q > 0)) return;
    const macros = calculateMacrosForQuantity(picked.nutrients, q, picked.servingSize);
    setCalories(String(macros.calories));
    setProtein(String(macros.protein));
    setCarbs(String(macros.carbs));
    setFat(String(macros.fat));
  };

  // Busca sugestões enquanto digita (300 ms), como o web.
  useEffect(() => {
    if (!typingRef.current) {
      typingRef.current = true;
      return;
    }
    const timer = setTimeout(async () => {
      if (foodName.length > 1) {
        try {
          const results = await searchFoods(foodName);
          setSuggestions(results);
          setShowSuggestions(results.length > 0);
        } catch {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [foodName]);

  const fillMacros = (food: FoodSearchResult) => {
    const macros = calculateMacrosForQuantity(food.nutrients, num(quantity) || 100, food.servingSize);
    setCalories(String(macros.calories));
    setProtein(String(macros.protein));
    setCarbs(String(macros.carbs));
    setFat(String(macros.fat));
  };

  const calculate = async () => {
    if (!foodName) {
      notifyInfo("Digite o nome do alimento primeiro!");
      return;
    }
    setCalculating(true);
    try {
      const results = await searchFoods(foodName);
      if (results.length === 0) {
        notifyInfo("Alimento não encontrado. Preencha manualmente.");
        return;
      }
      fillMacros(results[0]);
      setPicked(results[0]);
      setShowSuggestions(false);
      notifySuccess(`Macros de ${results[0].description} calculados!`);
    } catch {
      notifyInfo("Erro ao buscar dados. Tente novamente.");
    } finally {
      setCalculating(false);
    }
  };

  const selectFood = (food: FoodSearchResult) => {
    typingRef.current = false;
    setFoodName(food.description);
    setShowSuggestions(false);
    fillMacros(food);
    setPicked(food);
  };

  const addFood = () => {
    if (!foodName || !calories) return;
    if (!(num(calories) >= 0)) {
      notifyWarning("Calorias inválidas", "Digite um valor de calorias igual ou maior que zero.");
      return;
    }
    if (!(num(quantity) > 0)) {
      notifyWarning("Quantidade inválida", "Digite a quantidade em gramas, maior que zero.");
      return;
    }
    setFoods(prev => [
      ...prev,
      {
        id: generateId(),
        name: foodName,
        calories: num(calories),
        protein: num(protein) || 0,
        carbs: num(carbs) || 0,
        fat: num(fat) || 0,
        quantity: num(quantity),
        unit: "g",
      },
    ]);
    setFoodName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setQuantity("100");
    setPicked(null);
  };

  const save = async () => {
    if (!type || foods.length === 0 || saving) return;
    setSaving(true);
    try {
      await addMeal({
        type,
        date: getTodayString(),
        foods,
        totalCalories: foods.reduce((s, f) => s + f.calories, 0),
        totalProtein: foods.reduce((s, f) => s + f.protein, 0),
        totalCarbs: foods.reduce((s, f) => s + f.carbs, 0),
        totalFat: foods.reduce((s, f) => s + f.fat, 0),
      });
      notifySuccess("Refeição adicionada!");
      close();
    } catch (error) {
      // A folha fica aberta, com os alimentos, para tentar de novo.
      notifyError("Erro ao salvar", error instanceof Error ? error.message : undefined);
    }
    setSaving(false);
  };

  const numberField = (label: string, value: string, set: (v: string) => void, placeholder: string, manual = true) => (
    <View style={{ flex: 1 }}>
      <Input
        label={label}
        value={value}
        onChangeText={t => {
          if (manual) setPicked(null);
          set(t);
        }}
        placeholder={placeholder}
        keyboardType="decimal-pad"
      />
    </View>
  );

  return (
    <Sheet visible={!!type} onClose={close} title="Adicionar Alimento">
      <Marginalia>Nome do Alimento *</Marginalia>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          <Input
            placeholder="Ex: Frango grelhado"
            value={foodName}
            onChangeText={t => {
              setPicked(null);
              setFoodName(t);
            }}
          />
        </View>
        <Button label={calculating ? "Calc..." : "Calcular"} variant="ghost" compact onPress={calculate} disabled={calculating || !foodName} />
      </View>
      {showSuggestions && suggestions.length > 0 ? (
        <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, overflow: "hidden" }}>
          {suggestions.slice(0, 5).map((food, idx) => (
            <Pressable
              key={`${food.fdcId}-${idx}`}
              onPress={() => selectFood(food)}
              style={({ pressed }) => ({
                paddingHorizontal: 12,
                paddingVertical: 10,
                backgroundColor: pressed ? theme.primarySoft : idx % 2 === 0 ? theme.raised : "transparent",
                borderBottomWidth: idx < Math.min(5, suggestions.length) - 1 ? 1 : 0,
                borderBottomColor: theme.border,
              })}
            >
              <Txt variant="label" color={theme.primaryInk} style={{ fontFamily: fonts.bodySemi }}>
                {food.description}
              </Txt>
              <Txt variant="caption" muted>
                {food.nutrients.calories} kcal • P: {food.nutrients.protein}g • C: {food.nutrients.carbs}g • G: {food.nutrients.fat}g
              </Txt>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: "row", gap: 12 }}>
        {numberField("Calorias *", calories, setCalories, "0")}
        {numberField("Quantidade (g)", quantity, changeQuantity, "100", false)}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {numberField("Proteína (g)", protein, setProtein, "0")}
        {numberField("Carboidratos (g)", carbs, setCarbs, "0")}
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {numberField("Gordura (g)", fat, setFat, "0")}
        <View style={{ flex: 1 }} />
      </View>

      <Button label="+ Adicionar Alimento" variant="orange" onPress={addFood} disabled={!foodName || !calories} />

      {foods.length > 0 ? (
        <Card style={{ gap: 6 }}>
          <Txt variant="marginalia">Alimentos adicionados ({foods.length}):</Txt>
          {foods.map(f => (
            <View key={f.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
              <Txt variant="label" muted style={{ flex: 1 }} numberOfLines={1}>
                {f.name}{Number.isFinite(f.quantity) ? ` (${f.quantity}g)` : ""}
              </Txt>
              <Txt variant="caption" color={theme.primaryInk} style={{ fontFamily: fonts.bodySemi }}>
                {f.calories} kcal
              </Txt>
            </View>
          ))}
        </Card>
      ) : null}
      <Button label="Salvar Refeição" onPress={save} loading={saving} disabled={foods.length === 0} />
    </Sheet>
  );
}

const QUICK_WATER = [150, 200, 250, 300, 350, 400, 500, 750, 1000];

function WaterSheet({ visible, onClose, currentMl, goalMl }: { visible: boolean; onClose: () => void; currentMl: number; goalMl: number }) {
  const [amount, setAmount] = useState("250");
  const [adding, setAdding] = useState(false);
  const percentage = goalMl > 0 ? Math.min((currentMl / goalMl) * 100, 100) : 0;
  const ml = num(amount);
  const valid = !!ml && ml > 0;

  const add = async () => {
    if (!valid) {
      notifyInfo("Insira uma quantidade válida!");
      return;
    }
    setAdding(true);
    await addWaterMl(ml);
    notifySuccess(`${ml} mL de água adicionado!`);
    setAmount("250");
    setAdding(false);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Registrar Hidratação">
      <Card style={{ gap: 8, borderColor: `${WATER_COLOR}4d` }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Txt variant="bodyStrong" color={WATER_COLOR}>
            {currentMl} mL
          </Txt>
          <Txt variant="bodyStrong" muted>
            Meta: {goalMl} mL
          </Txt>
        </View>
        <ProgressBar percent={percentage} color={WATER_COLOR} height={10} />
        <Txt variant="caption" muted style={{ textAlign: "center" }}>
          {Math.round(percentage)}% da meta diária
        </Txt>
      </Card>
      <Marginalia>Quantidade rápida (mL)</Marginalia>
      <Segmented kind="stamp" options={QUICK_WATER.map(v => ({ value: String(v), label: `${v} mL` }))} value={amount} onChange={setAmount} />
      <Input label="Ou digite a quantidade personalizada (mL)" placeholder="250" keyboardType="number-pad" value={amount} onChangeText={setAmount} />
      <Button label={adding ? "Adicionando..." : `+ Adicionar ${amount || "0"} mL`} onPress={add} disabled={adding || !valid} />
    </Sheet>
  );
}

// Recebe uma key nova a cada abertura, então o formulário sempre começa das metas atuais.
function DietSettingsSheet({ visible, settings, onClose }: { visible: boolean; settings: DietSettings; onClose: () => void }) {
  const [form, setForm] = useState(settings);

  const field = (key: keyof Pick<DietSettings, "dailyCalorieGoal" | "proteinGoal" | "carbsGoal" | "fatGoal" | "waterGoal">, label: string, hint: string) => (
    <View style={{ gap: 4 }}>
      <Input
        label={label}
        value={String(form[key])}
        onChangeText={text => setForm(prev => ({ ...prev, [key]: Number(text.replace(/\D/g, "")) || 0 }))}
        keyboardType="number-pad"
      />
      <Txt variant="caption" muted>
        {hint}
      </Txt>
    </View>
  );

  return (
    <Sheet visible={visible} onClose={onClose} title="Ajustar Metas de Dieta">
      {field("dailyCalorieGoal", "Meta Calórica Diária", "Recomendação: 1800-2500 kcal/dia")}
      <Marginalia>Macronutrientes</Marginalia>
      {field("proteinGoal", "Proteína", "gramas")}
      {field("carbsGoal", "Carboidratos", "gramas")}
      {field("fatGoal", "Gordura", "gramas")}
      {field("waterGoal", "Meta de Hidratação", "Recomendação: 2000-3000 mL/dia (2-3 litros)")}
      <Button
        label="Salvar Metas"
        variant="orange"
        onPress={async () => {
          await updateDietSettings(form);
          notifySuccess("Metas de dieta atualizadas!");
          onClose();
        }}
      />
    </Sheet>
  );
}
