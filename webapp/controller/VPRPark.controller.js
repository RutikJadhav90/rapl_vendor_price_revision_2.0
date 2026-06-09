sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("vendorpricerevision2.0.controller.VPRPark", {

        onInit: function () {
            var oLocalModel = new sap.ui.model.json.JSONModel({ items: [] });
            this.getView().setModel(oLocalModel, "localModel");
            var oUIModel = new sap.ui.model.json.JSONModel({
                showExtraColumns: false,
                showConfirm: false
            });
            this.getView().setModel(oUIModel, "ui");
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1");                
        },

        onConfirm: function () {
            var oModel = this.getOwnerComponent().getModel("stepModel");
            oModel.setProperty("/step5", true);
            MessageToast.show("Confirm Successfully");
            this.getView().getModel("ui").setProperty("/showConfirm", false);
            // this.getOwnerComponent().getRouter().navTo("VPRPost");
            // MessageToast.show("Confirmed Successfully",{
            //         onClose: () => {
            //             this.getOwnerComponent().getRouter().navTo("VPRPost");
            //         }
            //     }
            // );
        },

        onToggleColumns: function () {
            var oUIModel = this.getView().getModel("ui");
            var bCurrent = oUIModel.getProperty("/showExtraColumns");
            oUIModel.setProperty("/showExtraColumns", !bCurrent);
        },

        onExecute: function () {
            var that = this;
            var oView = this.getView();
            var VPRNO_input2 = this.byId("VPRNO_input2").getValue();

            if (!VPRNO_input2) {
                MessageToast.show("Please Enter VPR NO");
                return;
            }

            var oFilter = new sap.ui.model.Filter("VPRNO", sap.ui.model.FilterOperator.EQ, VPRNO_input2);

            oView.setBusy(true);

            this.getView().getModel("YY1_NEWVPRCBO_CDS").read("/YY1_NEWVPRCBO", {
                filters: [oFilter],

                success: function (oData) {

                    var results = oData.results || [];

                    var aTaxCodes = [...new Set(results.map(item => item.TaxCode).filter(Boolean))];

                    if (aTaxCodes.length === 0) {
                        that.getView().getModel("localModel").setProperty("/items", results);
                        oView.setBusy(false);
                        return;
                    }

                    var aFilters = aTaxCodes.map(code =>
                        new sap.ui.model.Filter("TaxCode", sap.ui.model.FilterOperator.EQ, code)
                    );

                    var oTaxCodFilter = new sap.ui.model.Filter({ filters: aFilters, and: false });

                    that.getView().getModel("YY1_TAXCODEVPR_CDS").read("/YY1_TAXCODEVPR", {
                        filters: [oTaxCodFilter],
                        success: function (oTaxData) {

                            var taxResults = oTaxData.results || [];

                            var oTaxMap = {};

                            taxResults.forEach(function (tax) {
                                oTaxMap[tax.TaxCode] = tax;
                            });

                            var oTotals = {
                                VPRNO: "Total",
                                GRNQty: 0,
                                MIROQTY: 0,
                                PurRetQty: 0,
                                DeltaAmt: 0,
                                InvAmtwoTax: 0,
                                TotalInvAmt: 0,
                                isTotal: true
                            };

                            results.forEach(function (item) {

                                var tax = oTaxMap[item.TaxCode];

                                if (tax) {
                                    item.SGST = tax.SGST;
                                    item.CGST = tax.CGST;
                                    item.IGST = tax.IGST;
                                    item.RCMApplicable = tax.RCMApplicable;
                                    item.WithholdingTaxApplicable = tax.WithholdingTaxApplicable;
                                    item.TDSRate = tax.TDSRate;
                                } else {
                                    item.SGST = "0";
                                    item.CGST = "0";
                                    item.IGST = "0";
                                    item.RCMApplicable = "0";
                                    item.WithholdingTaxApplicable = "0";
                                    item.TDSRate = "0";
                                }

                                oTotals.GRNQty += Number(item.GRNQty) || 0;
                                oTotals.MIROQTY += Number(item.MIROQTY) || 0;
                                oTotals.PurRetQty += Number(item.PurRetQty) || 0;
                                oTotals.DeltaAmt += Number(item.DeltaAmt) || 0;
                                oTotals.InvAmtwoTax += Number(item.InvAmtwoTax) || 0;
                                oTotals.TotalInvAmt += Number(item.TotalInvAmt) || 0;

                            });

                            results.push(oTotals);
                            that.getView().getModel("localModel").setProperty("/items", results);
                            oView.setBusy(false);
                        },
                        error: function () {
                            MessageToast.show("Error fetching tax data");
                            oView.setBusy(false);
                        }
                    });
                },
                error: function () {
                    MessageToast.show("Error fetching data");
                    oView.setBusy(false);
                }
            });
        },

        Decimal: function (value, isTotal) {
            if (isTotal) {
                return "";
            }
            if (value === null || value === undefined || value === "") {
                return "";
            }
            var num = Number(value);
            if (isNaN(num)) {
                return "";
            }
            return num.toFixed(2);
        },

        Park: async function () {
            var that = this;
            var oView = this.getView();
            var oModel = oView.getModel("API_SUPPLIERINVOICE_PROCESS_SRV");
            var aModel = oView.getModel("YY1_IN_NEWVPRPARKDATAAPI_CDS");
            var aData = oView.getModel("localModel").getProperty("/items");
            var VPRNO_input = this.byId("VPRNO_input2").getValue();

            if (!VPRNO_input) {
                MessageToast.show("Please Enter VPR NO");
                return;
            }
            var oFilter = new Filter("VPRNO", FilterOperator.EQ, VPRNO_input);
            oView.setBusy(true);
            this.getView().getModel("YY1_NEWVPRCBO_CDS").read("/YY1_NEWVPRCBO", {
                filters: [oFilter],
                success: async function (oData) {
                    var results = oData.results || [];
                    var parkedRecords = results.filter(function (item) {
                        return item.ParkInvoiceNo;
                    });
                    var isAllParked = results.length > 0 && parkedRecords.length === results.length;
                    if (isAllParked) {
                        MessageBox.warning("Invoices already generated for all PO linked to this VPR NO");
                        oView.setBusy(false);
                        return;
                    }

                    if (parkedRecords.length > 0) {
                        MessageToast.show(
                            parkedRecords.length + " PO already parked. Processing remaining records"
                        );
                    }

                    oModel.setUseBatch(false);

                    var aValidData = aData.filter(function (row) {
                        return row.VPRNO !== "Total" && !row.ParkInvoiceNo;
                    });

                    var groupedData = {};

                    aValidData.forEach(function (item) {
                        var key = item.Supplier + "_" + item.PoNo;

                        if (!groupedData[key]) {
                            groupedData[key] = [];
                        }
                        groupedData[key].push(item);
                    });

                    var aSuccess = [];
                    var aFailed = [];
                    var counter = 1;

                    var aKeys = Object.keys(groupedData);

                    for (let k = 0; k < aKeys.length; k++) {

                        var key = aKeys[k];
                        var groupItems = groupedData[key];

                        var isBlocked = false;

                        for (let g = 0; g < groupItems.length; g++) {

                            var validation = await that.checkAlreadyProcessed(
                                aModel,
                                groupItems[g]
                            );

                            if (validation === "BLOCK") {
                                isBlocked = true;
                                break;
                            }
                        }

                        if (isBlocked) {
                            aFailed.push({
                                key: key,
                                message: "Already Parked"
                            });
                            continue;
                        }

                        var aItems = [];
                        var GrossAmt = 0;

                        groupItems.forEach(function (item, index) {

                            if (!item.DeltaAmt || Number(item.DeltaAmt) === 0) {
                                return;
                            }
                            const base = Math.abs(Number(item.DeltaAmt)) || 0;
                            const totalGST = Math.abs(Number(item.CGST)) + Math.abs(Number(item.SGST)) + Math.abs(Number(item.IGST))
                            GrossAmt += base + ((base * totalGST) / 100);

                            aItems.push({
                                SupplierInvoiceItem: String(index + 1).padStart(5, "0"),
                                IsSubsequentDebitCredit: "X",
                                PurchaseOrder: item.PoNo,
                                PurchaseOrderItem: item.PoItemNo.toString().padStart(5, "0"),
                                ReferenceDocument: item.GRNNO,
                                ReferenceDocumentItem: item.GRNNOItem.toString().padStart(4, "0"),
                                ReferenceDocumentFiscalYear: item.FiscalYear,
                                QuantityInPurchaseOrderUnit: String(Number(item.MIROQTY)),
                                PurchaseOrderQuantityUnit: item.BaseUnit,
                                SupplierInvoiceItemAmount: String(Math.abs(Number(item.DeltaAmt))),
                                SupplierInvoiceItemText: "Test",
                                TaxCode: item.TaxCode || "AD",
                                DocumentCurrency: "INR"
                            });
                        });

                        let totalDelta = groupItems.reduce(function(sum, item){
                            return sum + Number(item.DeltaAmt || 0);
                        }, 0);

                        let isCreditMemo = totalDelta < 0;
                        
                        var oPayload = {
                            CompanyCode: groupItems[0].CompanyCode,
                            DocumentDate: that.formatDate( new Date()),
                            PostingDate: that.formatDate( new Date()),
                            DueCalculationBaseDate: that.formatDate(groupItems[0].SupplierInvoiceDate),
                            TaxDeterminationDate: that.formatDate(groupItems[0].SupplierInvoiceDate),
                            SupplierInvoiceIDByInvcgParty:  groupItems[0].NewSupplInvNo,
                            BusinessSectionCode: groupItems[0].BusinessPlace,
                            InvoicingParty: groupItems[0].Supplier,
                            AccountingDocumentType: "RE",
                            DocumentCurrency: "INR",
                            InvoiceGrossAmount: String(Math.abs(GrossAmt)),
                            TaxIsCalculatedAutomatically: true,
                            DocumentHeaderText: "VPR",
                            SupplierPostingLineItemText: (groupItems[0].MaterialDesc || "VPR Adjustment").substring(0, 50),
                            SupplierInvoiceStatus: "A",
                            SupplierInvoiceIsCreditMemo: isCreditMemo ? "X" : "",
                            to_SuplrInvcItemPurOrdRef: {
                                results: aItems
                            }
                        };

                        try {
                            let response = await new Promise(function (resolve, reject) {
                                oModel.create("/A_SupplierInvoice", oPayload, {
                                    success: resolve,
                                    error: reject
                                });
                            });

                            var oCBOModel = oView.getModel("YY1_NEWVPRCBO_CDS");
                            var aUpdatePromises = [];

                            groupItems.forEach(function (item) {

                                var sPath = "/YY1_NEWVPRCBO(guid'" + item.SAP_UUID + "')";

                                var payload = {
                                    ParkInvoiceNo: response.SupplierInvoice,
                                    ParkApproved: "true"
                                };

                                var update = new Promise(function (resolve, reject) {
                                    oCBOModel.update(sPath, payload, {
                                        success: resolve,
                                        error: reject
                                    });
                                });
                                aUpdatePromises.push(update);
                            });

                            await Promise.all(aUpdatePromises);

                            aSuccess.push({
                                invoice: response.SupplierInvoice,
                                key: key
                            });

                        } catch (err) {
                            console.error("Error for:", key, err);
                            aFailed.push({
                                key: key,
                                message: "Error while parking"
                            });
                        }
                    }

                    oView.setBusy(false);

                    var sMsg = "";

                    if (aSuccess.length > 0) {
                        sMsg += "Invoices Created:\n\n";
                        aSuccess.forEach(function (s) {sMsg += s.invoice + " (" + s.key + ")\n";});
                        that.getView().getModel("ui").setProperty("/showConfirm", true);
                    }

                    if (aFailed.length > 0) {
                        sMsg += "\nFailed:\n\n";
                        aFailed.forEach(function (f) {sMsg += f.key + " - " + (f.message || "") + "\n";});
                    }

                    if (aFailed.length === 0) {
                        MessageBox.success(sMsg);
                    } else {
                        MessageBox.warning(sMsg);
                    }
                },

                error: function () {
                    MessageToast.show("Error fetching data");
                    oView.setBusy(false);
                }
            });
        },

        checkAlreadyProcessed: function (aModel, item) {
            return new Promise(function (resolve) {

                var aFilters = [
                    new sap.ui.model.Filter("PurchaseOrder", "EQ", item.PoNo),
                    new sap.ui.model.Filter("PurchaseOrderItem", "EQ", item.PoItemNo),
                    new sap.ui.model.Filter("ReferenceDocument", "EQ", item.GRNNO),
                    new sap.ui.model.Filter("SupplierInvoice", "EQ", item.MIRODocNo)
                ];

                aModel.read("/YY1_IN_NEWVPRParkDataAPI", {
                    filters: aFilters,
                    success: function (oData) {

                        if (!oData.results || oData.results.length === 0) {
                            resolve("ALLOW");
                        } else {
                            var status = oData.results[0].SupplierInvoiceStatus;

                            if (status === "A") {
                                resolve("BLOCK");
                            } else if (status === "5") {
                                resolve("ALLOW");
                            } else {
                                resolve("ALLOW");
                            }
                        }
                    },
                    error: function () {
                        resolve("ALLOW");
                    }
                });
            });
        },

        formatDate: function (dateStr) {

            if (!dateStr) {
                console.error("Date missing!");
                return null;
            }

            let oDate;

            if (typeof dateStr === "string" && dateStr.includes(".")) {
                let parts = dateStr.split(".");
                if (parts.length === 3) {
                    let day = parts[0];
                    let month = parts[1];
                    let year = parts[2];

                    oDate = new Date(`${year}-${month}-${day}T00:00:00`);
                }
            } else {
                oDate = new Date(dateStr);
            }

            if (!oDate || isNaN(oDate.getTime())) {
                console.error("Invalid Date format:", dateStr);
                return null;
            }
            return oDate.getFullYear() + "-" +
                String(oDate.getMonth() + 1).padStart(2, "0") + "-" +
                String(oDate.getDate()).padStart(2, "0") +
                "T00:00:00";
        },
    });
});