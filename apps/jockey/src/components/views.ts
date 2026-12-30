/** Ties registry ids to their React views. TypeScript fails the build if an id has no view. */
import type { ComponentType } from 'react';
import type { CustomViewId, ReferenceViewId } from '../registry/types';
import { AzElCalculator } from './calculators/AzElCalculator';
import { CompoundCalculator, DiscountCalculator, LoanCalculator, PayCalculator, TipCalculator } from './calculators/FinanceCalculators';
import { BaseConversionCalculator } from './calculators/BaseConversionCalculator';
import { LinkBudgetCalculator } from './calculators/LinkBudgetCalculator';
import { OhmsLawCalculator } from './calculators/OhmsLawCalculator';
import { CoordinateCalculator } from './calculators/CoordinateCalculator';
import { DateTimeCalculator } from './calculators/DateTimeCalculator';
import { GraphingCalculator } from './calculators/GraphingCalculator';
import { UnitConverter } from './calculators/UnitConverter';
import { WeldingCalculator } from './calculators/WeldingCalculator';
import { StandardCalculator } from './calculators/StandardCalculator';
import { Cables } from './refs/Cables';
import { AwgTable, Prefixes, RamPcie, Resistor } from './refs/Electronics';
import { ElectricalFormulas } from './refs/ElectricalFormulas';
import { FinanceReference } from './refs/FinanceReference';
import { Headers } from './refs/Headers';
import { ModCodRatios } from './refs/ModCodRatios';
import { NumberBases } from './refs/NumberBases';
import { CidrChart, IpPorts } from './refs/NetworkRefs';
import { DbChart, VswrChart, WaveguideCoax } from './refs/RfCharts';
import { Spectrum } from './refs/Spectrum';
import { BoltTorqueChart, DrillTapChart, FractionsChart } from './refs/ShopCharts';
import { SpeedReference } from './refs/SpeedReference';
import { WeldAluminumChart, WeldGasesChart, WeldRodsChart, WeldTungstenChart } from './refs/WeldingCharts';
import type { CalculatorProps, ReferenceProps } from './types';

export const CALCULATOR_VIEWS: Record<CustomViewId, ComponentType<CalculatorProps>> = {
  standard: StandardCalculator,
  bases: BaseConversionCalculator,
  ohms: OhmsLawCalculator,
  converter: UnitConverter,
  graph: GraphingCalculator,
  datetime: DateTimeCalculator,
  coords: CoordinateCalculator,
  tip: TipCalculator,
  discount: DiscountCalculator,
  pay: PayCalculator,
  loan: LoanCalculator,
  compound: CompoundCalculator,
  azel: AzElCalculator,
  link: LinkBudgetCalculator,
  welding: WeldingCalculator,
};

export const REFERENCE_VIEWS: Record<ReferenceViewId, ComponentType<ReferenceProps>> = {
  spectrum: Spectrum,
  db: DbChart,
  vswr: VswrChart,
  modcod: ModCodRatios,
  waveguide: WaveguideCoax,
  cidr: CidrChart,
  'ip-ports': IpPorts,
  cables: Cables,
  headers: Headers,
  'ram-pcie': RamPcie,
  resistor: Resistor,
  electrical: ElectricalFormulas,
  awg: AwgTable,
  prefixes: Prefixes,
  bases: NumberBases,
  speed: SpeedReference,
  finance: FinanceReference,
  fractions: FractionsChart,
  'drill-tap': DrillTapChart,
  'bolt-torque': BoltTorqueChart,
  'weld-rods': WeldRodsChart,
  'weld-gases': WeldGasesChart,
  'weld-aluminum': WeldAluminumChart,
  'weld-tungsten': WeldTungstenChart,
};
