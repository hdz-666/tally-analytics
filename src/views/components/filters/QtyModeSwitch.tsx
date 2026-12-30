import { Segmented, Select, Space, Tooltip } from "antd";
import { MAIN_UNIT, type QtyMode, type QtyView } from "@/viewmodels/useQtyMode";

/** ₹ Value / Pcs / alternate unit, plus which alternate unit when there are several. */
export default function QtyModeSwitch({ view }: { view: QtyView }) {
  const { mode, setMode, altUnit, setAltUnit, units } = view;
  const altLabel = altUnit ?? "Alt unit";
  return (
    <Space size={4} wrap={false}>
      <Segmented<QtyMode>
        value={mode}
        onChange={setMode}
        aria-label="Show as"
        options={[
          { value: "value", label: "₹ Value" },
          { value: "main", label: MAIN_UNIT },
          {
            value: "alt",
            disabled: !units.length,
            label: (
              <Tooltip
                title={
                  units.length
                    ? `Only items with an alternate unit, in that unit (${units
                        .map((u) => `${u.uom}: ${u.items} items`)
                        .join(", ")})`
                    : "No items have an alternate unit"
                }
              >
                {altLabel}
              </Tooltip>
            ),
          },
        ]}
      />
      {mode === "alt" && units.length > 1 && (
        <Select
          size="middle"
          value={altUnit}
          onChange={setAltUnit}
          style={{ width: 90 }}
          aria-label="Alternate unit"
          options={units.map((u) => ({ value: u.uom, label: u.uom }))}
        />
      )}
    </Space>
  );
}
