export const productDetails = {
  adaptery: {
    transformer: "adapter_detail",
    compatibility: "brzdic_vozidla",
    fields: [
      ["typ", "datagrid.type"],
      ["prumer", "datagrid.diameter"],
      ["typ_uchyceni", "datagrid.attached_type"],
      ["roztec_brzdice", "datagrid.brakepad_spacing"],
    ],
  },
  brzdice: {
    transformer: "brzdic_detail",
    compatibility: "brzdic_vozidla",
    fields: [
      ["typ_uchyceni", "datagrid.attached_type"],
      ["pocet_pistku", "datagrid.pistku_count"],
    ],
  },
  desticky: {
    transformer: "desticka_detail",
    compatibility: "desticka_vozidla",
    fields: [["typ", "datagrid.type"]],
  },
  hadicky: {
    transformer: "hadicka_detail",
    compatibility: "hadicka_vozidla",
    fields: [],
  },
  kotouce: {
    transformer: "kotouc_detail",
    compatibility: "kotouc_vozidla",
    fields: [
      ["typ", "datagrid.type"],
      ["poznamka", "datagrid.pocet_der"],
      ["vnejsi_prumer", "datagrid.outer_diameter"],
      ["roztecny_prumer", "datagrid.pitch_diameter"],
      ["vnitrni_prumer", "datagrid.inside_diameter"],
      ["tloustka", "datagrid.thickness"],
    ],
  },
  pumpy: {
    transformer: "pumpa_detail",
    compatibility: "pumpa_vozidla",
    fields: [["prumer", "datagrid.diameter"]],
  },
  prislusenstvi: {
    transformer: "prislusenstvi_detail",
    compatibility: "prislusenstvi_vozidla",
    fields: [["typ", "datagrid.type"]],
  },
};
