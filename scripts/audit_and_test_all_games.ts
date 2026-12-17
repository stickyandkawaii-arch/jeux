import fs from 'fs';
import path from 'path';
import { 
  GAME_MODEL_DEFINITIONS, 
  TOTAL_CANONICAL_MODELS_COUNT,
  getAllGameModelDefinitions,
  getGameModelDefinition,
  validateAnyGame,
  normalizeAnyGameData
} from '../src/utils/gameModelRegistry';
import { GAME_TEMPLATES_SPECIFICATION } from '../src/utils/gameTemplatesSpecification';
import { ADVENTURE_SPECIFICATION } from '../src/utils/adventureSpecification';
import { validateAndPrepareAdventureImport } from '../src/utils/adventureEngine';

interface AuditResult {
  modelType: string;
  label: string;
  category: string;
  hasDefaultData: boolean;
  defaultDataValid: boolean;
  hasCanonicalExample: boolean;
  canonicalExampleValid: boolean;
  normalizationValid: boolean;
  jsonRoundtripValid: boolean;
  errors: string[];
}

async function runAudit() {
  console.log('='.repeat(80));
  console.log('AUDIT COMPLET DES MODÈLES DE JEUX ET AVENTURES STICKY & KAWAII');
  console.log('='.repeat(80));

  console.log(`\n1. VÉRIFICATION DU REGISTRE DES MODÈLES`);
  console.log(`- Nombre canonique déclaré : ${TOTAL_CANONICAL_MODELS_COUNT}`);
  const definitions = getAllGameModelDefinitions();
  console.log(`- Nombre d'entrées réelles dans le registre : ${definitions.length}`);
  
  if (definitions.length !== TOTAL_CANONICAL_MODELS_COUNT) {
    throw new Error(`Incohérence : ${definitions.length} définitions trouvées au lieu de ${TOTAL_CANONICAL_MODELS_COUNT}`);
  }

  const results: AuditResult[] = [];
  let totalErrors = 0;

  for (const def of definitions) {
    const errors: string[] = [];
    
    // Test 1: createDefaultData()
    const defaultData = def.createDefaultData();
    const hasDefaultData = defaultData !== null && typeof defaultData === 'object';
    if (!hasDefaultData) {
      errors.push('createDefaultData() a renvoyé une valeur invalide');
    }
    
    // Test 2: Validation of defaultData
    const defaultValidation = def.validateData(defaultData);
    const defaultDataValid = Boolean(defaultValidation.valid);
    if (!defaultDataValid) {
      errors.push(`Validation defaultData échouée : ${defaultValidation.errors.join('; ')}`);
    }

    // Test 3: Canonical example
    const example = def.canonicalExamplePayload;
    const hasCanonicalExample = example && example.gameType === def.gameType && example.data !== undefined;
    if (!hasCanonicalExample) {
      errors.push('canonicalExamplePayload incomplet ou absent');
    }

    // Test 4: Validation of canonical example data
    const exampleValidation = def.validateData(example.data);
    const canonicalExampleValid = Boolean(exampleValidation.valid);
    if (!canonicalExampleValid) {
      errors.push(`Validation canonicalExample échouée : ${exampleValidation.errors.join('; ')}`);
    }

    // Test 5: Normalization preserves validity
    const normResult = def.normalizeData(example.data);
    const normalizedValidation = def.validateData(normResult.normalized);
    const normalizationValid = Boolean(normalizedValidation.valid);
    if (!normalizationValid) {
      errors.push(`Validation post-normalisation échouée : ${normalizedValidation.errors.join('; ')}`);
    }

    // Test 6: Full game validation via validateAnyGame
    const fullGameValidation = validateAnyGame(example);
    if (!fullGameValidation.valid) {
      errors.push(`Validation validateAnyGame échouée : ${fullGameValidation.errors.join('; ')}`);
    }

    // Test 7: JSON serialization round-trip
    const jsonStr = JSON.stringify(example);
    const parsed = JSON.parse(jsonStr);
    const roundtripValidation = def.validateData(parsed.data);
    const jsonRoundtripValid = Boolean(roundtripValidation.valid);
    if (!jsonRoundtripValid) {
      errors.push(`Échec après roundtrip JSON : ${roundtripValidation.errors.join('; ')}`);
    }

    if (errors.length > 0) totalErrors += errors.length;

    results.push({
      modelType: def.gameType,
      label: def.label,
      category: def.category,
      hasDefaultData,
      defaultDataValid,
      hasCanonicalExample: Boolean(hasCanonicalExample),
      canonicalExampleValid,
      normalizationValid,
      jsonRoundtripValid,
      errors
    });
  }

  console.log(`\n2. RÉSULTATS PAR MODÈLE (${results.length}/${TOTAL_CANONICAL_MODELS_COUNT}) :`);
  for (const r of results) {
    const status = r.errors.length === 0 ? '✅ VALIDE' : '❌ ERREUR';
    console.log(`  [${status}] ${r.modelType.padEnd(18)} (${r.label}) - Catégorie: ${r.category}`);
    if (r.errors.length > 0) {
      for (const err of r.errors) {
        console.log(`      ⚠️ ${err}`);
      }
    }
  }

  // 3. Test Adventure Examples
  console.log(`\n3. VÉRIFICATION DES SPÉCIFICATIONS D'AVENTURES`);
  
  const linearPayload = ADVENTURE_SPECIFICATION.examples.linearFiveGameTypesAdventure;
  const linearReport = validateAndPrepareAdventureImport(linearPayload, [], []);
  console.log(`- Test de l'aventure linéaire : "${linearPayload.adventure.title}" (${linearPayload.adventure.steps.length} étapes, ${linearPayload.games?.length || 0} jeux embarqués)`);
  if (!linearReport.report.valid) {
    for (const err of linearReport.report.errors) {
      console.error(`  ❌ Erreur aventure linéaire : ${err.message}`);
      totalErrors++;
    }
  } else {
    console.log(`  ✅ Structure aventure linéaire valide`);
  }
  for (const game of linearPayload.games || []) {
    const v = validateAnyGame(game);
    if (!v.valid) {
      console.error(`  ❌ Jeu embarqué "${game.title}" (${game.gameType}) invalide : ${v.errors.join(', ')}`);
      totalErrors += v.errors.length;
    } else {
      console.log(`  ✅ Jeu embarqué [${game.gameType}] "${game.title}" - OK`);
    }
  }

  const branchingPayload = ADVENTURE_SPECIFICATION.examples.branchingMultiEndingAdventure;
  const branchingReport = validateAndPrepareAdventureImport(branchingPayload, [], []);
  console.log(`\n- Test de l'aventure à embranchements : "${branchingPayload.adventure.title}" (${branchingPayload.adventure.steps.length} étapes, ${branchingPayload.games?.length || 0} jeux embarqués)`);
  if (!branchingReport.report.valid) {
    for (const err of branchingReport.report.errors) {
      console.error(`  ❌ Erreur aventure à embranchements : ${err.message}`);
      totalErrors++;
    }
  } else {
    console.log(`  ✅ Structure aventure à embranchements valide`);
  }
  for (const game of branchingPayload.games || []) {
    const v = validateAnyGame(game);
    if (!v.valid) {
      console.error(`  ❌ Jeu embarqué "${game.title}" (${game.gameType}) invalide : ${v.errors.join(', ')}`);
      totalErrors += v.errors.length;
    } else {
      console.log(`  ✅ Jeu embarqué [${game.gameType}] "${game.title}" - OK`);
    }
  }

  // 4. Export JSON specification files to /public
  console.log(`\n4. EXPORT DES FICHIERS DE SPÉCIFICATIONS PUBLIQUES`);
  const publicDir = path.resolve(process.cwd(), 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const gameTemplatesPath = path.join(publicDir, 'specification-modeles-jeux-sticky-kawaii.json');
  fs.writeFileSync(gameTemplatesPath, JSON.stringify(GAME_TEMPLATES_SPECIFICATION, null, 2), 'utf-8');
  console.log(`  ✅ Spécification des 34 modèles de jeux écrite : ${gameTemplatesPath}`);

  const adventureSpecPath = path.join(publicDir, 'specifications-aventures-sticky-kawaii.json');
  fs.writeFileSync(adventureSpecPath, JSON.stringify(ADVENTURE_SPECIFICATION, null, 2), 'utf-8');
  console.log(`  ✅ Spécification des aventures écrite : ${adventureSpecPath}`);

  console.log('\n' + '='.repeat(80));
  if (totalErrors === 0) {
    console.log(`🎉 SUCCÈS COMPLET : Les ${TOTAL_CANONICAL_MODELS_COUNT} modèles de jeux et les spécifications d'aventures sont 100% valides et synchronisés !`);
  } else {
    console.error(`❌ ÉCHEC : ${totalErrors} erreur(s) détectée(s) lors de l'audit.`);
    process.exit(1);
  }
  console.log('='.repeat(80));
}

runAudit().catch((err) => {
  console.error('Fatal audit failure:', err);
  process.exit(1);
});
