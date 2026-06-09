sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "sap/m/Token",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/export/Spreadsheet",
    "sap/ui/export/library"
], function (Controller, JSONModel, MessageBox, MessageToast, Token, Filter, FilterOperator, Spreadsheet, exportLibrary) {

    "use strict";

    return Controller.extend("vendorpricerevision2.0.controller.VPRData", {

        onInit: function () {
            var oUIModel = this.getOwnerComponent().getModel("ui");
            oUIModel.setProperty("/showConfirm", true);
            oUIModel.setProperty("/isDownloadDone", false);
            var oLocalModel = new JSONModel({ items: [] });
            this.getView().setModel(oLocalModel, "localModel");
            var oViewModel = new JSONModel({ busy: true });
            this.getView().setModel(oViewModel, "viewModel");
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("VPRData").attachPatternMatched(this._onRouteMatched, this);
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1");                
        },

        onConfirm: function () {
            var oModel = this.getOwnerComponent().getModel("stepModel");
            oModel.setProperty("/step1", true);
            MessageToast.show("Confirm Successfully");
            this.getView().getModel("ui").setProperty("/showConfirm", false);
            //this.getOwnerComponent().getRouter().navTo("UploadVPRData");
            // MessageToast.success("Confirmed Successfully",{
            //         onClose: () => {
            //             this.getOwnerComponent().getRouter().navTo("UploadVPRData");
            //         }
            //     }
            // );
        },

        onToggleColumns: function () {
            var oUIModel = this.getView().getModel("ui");
            var current = oUIModel.getProperty("/showExtraColumns");
            oUIModel.setProperty("/showExtraColumns", !current);
        },

        _onRouteMatched: function () {
            this.getView().setBusy(false);
            this._attachPasteHandlers();
        },
        
        onAfterRendering: function () {
            this._attachPasteHandlers();
        },
        
        _attachPasteHandlers: function () {
            [
                "CompanyCode_input",
                "plant_input",
                "vendor_input",
                "Material_input",
                "PurchaseOrder_input"
            ].forEach(function (sId) {
                var oControl = this.byId(sId);
                if (oControl && !oControl._pasteAttached) {
                    oControl.attachBrowserEvent("paste", this._onMultiInputPaste.bind(this));
                    oControl._pasteAttached = true;
                }
            }.bind(this));
        },

        onValueHelpRequestCompanyCode: function () {
            this._openSelectDialog({
                title: "Select Company Code",
                entity: "/YY1_NewExtVPRAPI",
                modelName: "mainService",
                key: "CompanyCode",
                targetInput: "CompanyCode_input"
            });
        },

        onValueHelpRequestPlant: function () {
            this._openSelectDialog({
                title: "Select Plant",
                entity: "/YY1_NewExtVPRAPI",
                modelName: "mainService",
                key: "Plant",
                targetInput: "plant_input"
            });
        },

        onValueHelpRequestVendor: function () {
            this._openSelectDialog({
                title: "Select Vendor",
                entity: "/YY1_NewExtVPRAPI",
                modelName: "mainService",
                key: "Supplier",
                targetInput: "vendor_input"
            });
        },

        onValueHelpRequestMaterial: function () {
            this._openSelectDialog({
                title: "Select Vendor",
                entity: "/YY1_NewExtVPRAPI",
                modelName: "mainService",
                key: "Material",
                targetInput: "Material_input"
            });
        },

        onValueHelpRequestPurchaseOrder: function () {
            this._openSelectDialog({
                title: "Select Purchase Order",
                entity: "/YY1_NewExtVPRAPI",
                modelName: "mainService",
                key: "PurchasingDocument",
                targetInput: "PurchaseOrder_input"
            });
        },

        _openSelectDialog: function (oConfig) {

            var that = this;
            var oModel = this.getOwnerComponent().getModel(oConfig.modelName);

            sap.ui.core.BusyIndicator.show(0);

            oModel.read(oConfig.entity, {
                 urlParameters: {
                        "$top": 200000,
                        "$select": oConfig.key
                        },
                success: function (oData) {

                    sap.ui.core.BusyIndicator.hide();

                    var oSeen = {};
                    var aItems = [];

                    oData.results.forEach(function (oRow) {

                        var sValue = oRow[oConfig.key];

                        if (sValue && !oSeen[sValue]) {
                            oSeen[sValue] = true;

                            aItems.push({
                                value: sValue.toString().trim()
                            });
                        }
                    });
                    var oVHModel = new sap.ui.model.json.JSONModel(aItems);
                    var oDialog = new sap.m.SelectDialog({
                        title: oConfig.title,
                        multiSelect: true,
                        rememberSelections: true,
                        liveChange: function (oEvent) {
                            var sValue = oEvent.getParameter("value");
                            var oFilter = new sap.ui.model.Filter(
                                "value",
                                sap.ui.model.FilterOperator.Contains,
                                sValue
                            );
                            oEvent.getSource().getBinding("items").filter([oFilter]);
                        },
                        items: {
                            path: "/",
                            template: new sap.m.StandardListItem({
                                title: "{value}"
                            })
                        },
                        confirm: function (oEvent) {
                            var aContexts = oEvent.getParameter("selectedContexts") || [];
                            var oMultiInput = that.byId(oConfig.targetInput);
                            var aExistingTokens = oMultiInput.getTokens().map(function (t) {return t.getKey();});
                            aContexts.forEach(function (oCtx) {
                                var sValue = oCtx.getObject().value;
                                if (aExistingTokens.indexOf(sValue) === -1) {
                                    oMultiInput.addToken(
                                        new sap.m.Token({
                                            key: sValue,
                                            text: sValue
                                        })
                                    );
                                    aExistingTokens.push(sValue);
                                }
                            });
                            that._updateCommaSeparated(oMultiInput);
                            oDialog.destroy();
                        },
                        cancel: function () {
                            oDialog.destroy();
                        }
                    });
                    oDialog.setModel(oVHModel);
                    oDialog.open();
                },
                error: function () {
                    sap.ui.core.BusyIndicator.hide();
                    sap.m.MessageToast.show("Failed to load value help data");
                }
            });
        },

        onManualChange: function (oEvent) {
            var oMultiInput = oEvent.getSource();
            var sValue = oMultiInput.getValue().trim();

            if (!sValue) return;

            var bExists = oMultiInput.getTokens().some(function (oToken) {
                return oToken.getKey() === sValue;
            });

            if (!bExists) {
                oMultiInput.addToken(new Token({ key: sValue, text: sValue }));
            }

            oMultiInput.setValue("");
            this._updateCommaSeparated(oMultiInput);
        },

        _onMultiInputPaste: function (oEvent) {
            var oMultiInput = sap.ui.getCore().byId(oEvent.currentTarget.id);
            var sPasteData = (oEvent.originalEvent || oEvent).clipboardData.getData("text");

            if (!sPasteData) return;

            oEvent.preventDefault();
            var aValues = sPasteData.split(/[\n\t, ]+/).map(v => v.trim()).filter(Boolean);

            var oExisting = {};
            oMultiInput.getTokens().forEach(function (oToken) {
                oExisting[oToken.getKey()] = true;
            });

            aValues.forEach(function (sValue) {
                if (!oExisting[sValue]) {
                    oMultiInput.addToken(new Token({ key: sValue, text: sValue }));
                    oExisting[sValue] = true;
                }
            });

            oMultiInput.setValue("");
            this._updateCommaSeparated(oMultiInput);
        },

        onPlantTokenChange: function (oEvent) {
            this._updateCommaSeparated(oEvent.getSource());
        },

        _updateCommaSeparated: function (oMultiInput) {
            var aValues = oMultiInput.getTokens().map(t => t.getKey());
            oMultiInput.data("commaSeparated", aValues.join(","));
        },
 
        _addMultiInputORFilter: function (sField, sControlId, aFilters) {
            var oMI = this.byId(sControlId);
            if (!oMI) return;

            var aTokens = oMI.getTokens();
            if (!aTokens.length) return;

            var aORFilters = aTokens.map(function (oToken) {
                return new Filter(sField, FilterOperator.EQ, oToken.getKey());
            });

            aFilters.push(new Filter({ filters: aORFilters, and: false }));
        },

        onExecute: function () {
            
            var that = this;
            var aFilters = [];

            var CompanyCode = this.byId("CompanyCode_input");

            if (CompanyCode.getTokens().length === 0) {
                MessageToast.show("Please Enter Company Code");
                return;
            }

            this._addMultiInputORFilter("CompanyCode", "CompanyCode_input", aFilters);
            this._addMultiInputORFilter("Plant", "plant_input", aFilters);
            this._addMultiInputORFilter("Supplier", "vendor_input", aFilters);
            this._addMultiInputORFilter("Material", "Material_input", aFilters);
            this._addMultiInputORFilter("PurchaseOrder", "PurchaseOrder_input", aFilters);

            var oDateFrom = this.byId("creation_date_from").getValue();
            var oDateTo = this.byId("creation_date_to").getValue();

            if (oDateFrom && oDateTo && oDateFrom > oDateTo) {
                MessageToast.show("From Date cannot be greater than To Date");
                return;
            }

            if (oDateFrom && oDateTo) {
                aFilters.push(new Filter({ path: "PostingDate", operator: FilterOperator.BT, value1: oDateFrom, value2: oDateTo}));
            } else if (oDateFrom) {
                aFilters.push(new Filter("PostingDate", FilterOperator.GE, oDateFrom));
            } else if (oDateTo) {
                aFilters.push(new Filter("PostingDate", FilterOperator.LE, oDateTo));
            }

            this.getView().setBusy(true);

            this.getView().getModel("mainService").read("/YY1_NewExtVPRAPI", {
                filters: aFilters,
                success: function (oData) {
                    
                    if (!oData.results || oData.results.length === 0) {
                        that.getView().setBusy(false);
                        MessageToast.show("No data found");
                        return;
                    }

                    var aMainData = oData.results;

                    // var aRefDocs = aMainData
                    //     .filter(o => o.GoodsMovementType === "102")
                    //     .map(o => o.ReversedMaterialDocument);

                    var aRefDocs = aMainData.filter(o => o.GoodsMovementType === "102")
                        .map(o => {
                            return {
                                doc: String(o.ReversedMaterialDocument),
                                item: String(o.PurchaseOrderItem)
                            };
                        });

                    aMainData = aMainData.filter(o => o.GoodsMovementType !== "102");

                    // aMainData = aMainData.filter(o => {
                    //     var doc = String(o.MaterialDocument);
                    //     return !aRefDocs.includes(doc) && !doc.startsWith("4");
                    // });

                    aMainData = aMainData.filter(o => {
                        var doc = String(o.MaterialDocument);
                        var item = String(o.PurchaseOrderItem);
                        var isReversed = aRefDocs.some(ref =>
                            ref.doc === doc && ref.item === item
                        );
                        return !isReversed && !doc.startsWith("4");
                    });

                    var aWithRef = [];
                    var aWithoutRef = [];

                    aMainData.forEach(function (o) {
                        if (o.MaterialDocument && o.MaterialDocumentItem &&
                            o.MaterialDocument !== "" && o.MaterialDocumentItem !== "0000") {
                            aWithRef.push(o);
                        } else {
                            aWithoutRef.push(o);
                        }
                    });

                    var aSecondFilters = [];

                    aWithRef.forEach(function (o) {
                        aSecondFilters.push(new Filter({
                            filters: [
                                new Filter("ReferenceDocument_1", FilterOperator.EQ, o.MaterialDocument),
                                new Filter("ReferenceDocumentItem_1", FilterOperator.EQ, o.MaterialDocumentItem),
                                new Filter("PurchasingDocument", FilterOperator.EQ, o.PurchaseOrder),
                                new Filter("PurchasingDocumentItem", FilterOperator.EQ, o.PurchaseOrderItem)
                            ],
                            and: true
                        }));
                    });

                    var oSecondModel = that.getView().getModel("YY1_YY1_IN_NEWVPR4API_CDS");

                    if (aSecondFilters.length === 0) {
                        that._processFinalData(aMainData, []);
                        return;
                    }

                    var oFinalFilter = new Filter({ filters: aSecondFilters, and: false });

                    oSecondModel.read("/YY1_YY1_IN_NEWVPR4API", {
                        filters: [oFinalFilter],
                        success: function (oPOData) {
                            that._processFinalData(aMainData, oPOData.results);
                        },

                        error: function () {
                            that._processFinalData(aMainData, []);
                        }
                    });
                },
                error: function () {
                    that.getView().setBusy(false);
                    MessageToast.show("Error fetching main data");
                }
            });
        },

        _processFinalData: function (aMainData, aPOResults) {

            var that = this;
            var aMerged = aMainData.map(function (item) {

                var oMatch = aPOResults.find(function (po) {
                    return po.ReferenceDocument_1 === item.MaterialDocument &&
                        po.ReferenceDocumentItem_1 === item.MaterialDocumentItem;
                }) || {};

                var oNew = {};

                Object.keys(item).forEach(function (key) {
                    oNew["YY1_NewExtVPRAPI_" + key] = item[key];
                });

                Object.keys(oMatch).forEach(function (key) {
                    oNew["YY1_YY1_IN_NEWVPR4API_" + key] = oMatch[key];
                });

                return oNew;
            });

            var totalGRN = 0;
            var totalMIRO = 0;
            var totalSupplierInvoiceItemAmount = 0;
            var totalInvoiceGrossAmount = 0;

            aMerged.forEach(function (o) {

                var miroQty = parseFloat(o.YY1_YY1_IN_NEWVPR4API_QuantityInPurchaseOrderUnit || 0);
                var invAmt = parseFloat(o.YY1_YY1_IN_NEWVPR4API_SupplierInvoiceItemAmount || 0);

                if (miroQty && miroQty !== 0) {
                    o.MiroRate = (invAmt / miroQty).toFixed(2);
                } else {
                    o.MiroRate = "";
                }

                var entryQty = parseFloat(o.YY1_NewExtVPRAPI_QuantityInEntryUnit || 0);
                var poQty = parseFloat(o.YY1_YY1_IN_NEWVPR4API_QuantityInPurchaseOrderUnit || 0);
                var SupplierInvoiceItemAmount = parseFloat(o.YY1_YY1_IN_NEWVPR4API_SupplierInvoiceItemAmount || 0);
                var InvoiceGrossAmount = parseFloat(o.YY1_YY1_IN_NEWVPR4API_InvoiceGrossAmount || 0);

                var entryExists =   o.YY1_NewExtVPRAPI_QuantityInEntryUnit !== undefined &&
                                    o.YY1_NewExtVPRAPI_QuantityInEntryUnit !== null &&
                                    o.YY1_NewExtVPRAPI_QuantityInEntryUnit !== "";

                var poExists =  o.YY1_YY1_IN_NEWVPR4API_QuantityInPurchaseOrderUnit !== undefined &&
                                o.YY1_YY1_IN_NEWVPR4API_QuantityInPurchaseOrderUnit !== null &&
                                o.YY1_YY1_IN_NEWVPR4API_QuantityInPurchaseOrderUnit !== "";

                if (!entryExists && !poExists) {
                    o.QtyStatus = "Error";
                } 
                else if (!entryExists || !poExists) {
                    o.QtyStatus = "Warning";
                } 
                else if (entryQty === poQty) {
                    o.QtyStatus = "Success";
                } 
                else {
                    o.QtyStatus = "Information";
                }

                totalGRN += entryQty;
                totalMIRO += poQty;
                totalSupplierInvoiceItemAmount += SupplierInvoiceItemAmount;
                totalInvoiceGrossAmount += InvoiceGrossAmount;
            });

            var oTotalRow = {
                YY1_NewExtVPRAPI_CompanyCode: "Total",
                YY1_NewExtVPRAPI_QuantityInEntryUnit: totalGRN.toFixed(2),
                YY1_YY1_IN_NEWVPR4API_QuantityInPurchaseOrderUnit: totalMIRO.toFixed(2),
                YY1_YY1_IN_NEWVPR4API_SupplierInvoiceItemAmount: totalSupplierInvoiceItemAmount.toFixed(2),
                YY1_YY1_IN_NEWVPR4API_InvoiceGrossAmount: totalInvoiceGrossAmount.toFixed(2),
            };

            aMerged.push(oTotalRow);

            that.getView().getModel("localModel").setProperty("/items", aMerged);
            that.getView().setBusy(false);
        },

        Decimal: function (value) {
            if (value === null || value === undefined || value === "") {
                return "";
            }
            var num = Number(value);
            if (isNaN(num)) {
                return value;
            }
            return num.toFixed(2);
        },

        onDownload: function () {

            var that = this;
            var aData = this.getView().getModel("localModel").getProperty("/items");

            if (!aData || aData.length === 0) {
                sap.m.MessageToast.show("No data to download");
                return;
            }

             var aExportData = aData.map(function (o) {

                return {
                    ...o,

                    YY1_NewExtVPRAPI_PostingDate: o.YY1_NewExtVPRAPI_PostingDate
                        ? new Date(o.YY1_NewExtVPRAPI_PostingDate)
                        : null,

                    YY1_NewExtVPRAPI_PurchaseOrderDate: o.YY1_NewExtVPRAPI_PurchaseOrderDate
                        ? new Date(o.YY1_NewExtVPRAPI_PurchaseOrderDate)
                        : null,

                    YY1_YY1_IN_NEWVPR4API_DocumentDate_1: o.YY1_YY1_IN_NEWVPR4API_DocumentDate_1
                        ? new Date(o.YY1_YY1_IN_NEWVPR4API_DocumentDate_1)
                        : null,

                    YY1_YY1_IN_NEWVPR4API_PostingDate: o.YY1_YY1_IN_NEWVPR4API_PostingDate
                        ? new Date(o.YY1_YY1_IN_NEWVPR4API_PostingDate)
                        : null,

                    POStatus:
                        (o.YY1_NewExtVPRAPI_ReleaseIsNotCompleted === true ||
                            o.YY1_NewExtVPRAPI_ReleaseIsNotCompleted === "true")
                            ? "Pending"
                            : "Released"
                };
            });

            var aColumns = [
                { label: "Company Code", property: "YY1_NewExtVPRAPI_CompanyCode" },
                { label: "Plant", property: "YY1_NewExtVPRAPI_Plant" },
                { label: "GRN No", property: "YY1_NewExtVPRAPI_MaterialDocument" },
                { label: "GRN No Item", property: "YY1_NewExtVPRAPI_MaterialDocumentItem" },
                { label: "GRN Pstg Date", property: "YY1_NewExtVPRAPI_PostingDate", type: "date", format: "dd.MM.yyyy"},
                { label: "GRN QTY", property: "YY1_NewExtVPRAPI_QuantityInEntryUnit" },
                { label: "PO NO", property: "YY1_NewExtVPRAPI_PurchaseOrder" },
                { label: "PO Date", property: "YY1_NewExtVPRAPI_PurchaseOrderDate", type: "date", format: "dd.MM.yyyy"},
                { label: "PO Item", property: "YY1_NewExtVPRAPI_PurchaseOrderItem" },
                { label: "Supplier", property: "YY1_NewExtVPRAPI_Supplier" },
                { label: "Supplier Name", property: "YY1_NewExtVPRAPI_SupplierName" },
                { label: "Supller Invoice No", property: "YY1_YY1_IN_NEWVPR4API_DocumentReferenceID" },
                { label: "Supplier Invoice Date", property: "YY1_YY1_IN_NEWVPR4API_DocumentDate_1", type: "date", format: "dd.MM.yyyy"},
                { label: "Miro Doc No", property: "YY1_YY1_IN_NEWVPR4API_ReferenceDocument" },
                { label: "Miro Posting Date", property: "YY1_YY1_IN_NEWVPR4API_PostingDate", type: "date", format: "dd.MM.yyyy"},
                { label: "Fiscal Year", property: "YY1_YY1_IN_NEWVPR4API_FiscalYear" },
                { label: "Material No", property: "YY1_NewExtVPRAPI_Material" },
                { label: "Material Description", property: "YY1_NewExtVPRAPI_PurchaseOrderItemText" },
                { label: "Miro QTY", property: "YY1_YY1_IN_NEWVPR4API_QuantityInPurchaseOrderUnit" },
                { label: "Base Unit", property: "YY1_NewExtVPRAPI_EntryUnit" },
                { label: "Po Net Price", property: "YY1_NewExtVPRAPI_NetPriceAmount" },
                { label: "Miro Rate", property: "MiroRate" },
                { label: "Purchase Return Qty", property: " " },
                { label: "New Price", property: " " },
                { label: "Po Price Unit", property: "YY1_NewExtVPRAPI_NetPriceQuantity" },
                { label: "Invoice Tax Code", property: "YY1_NewExtVPRAPI_TaxCode" },
                { label: "PO Tax Code", property: "YY1_NewExtVPRAPI_TaxCode" },
                { label: "Inv Amt w/o Tax", property: "YY1_YY1_IN_NEWVPR4API_SupplierInvoiceItemAmount" },
                { label: "Inv CGST Amount", property: "YY1_YY1_IN_NEWVPR4API_AmountInCompanyCodeCurrency_1" },
                { label: "Inv SGST Amount", property: "YY1_YY1_IN_NEWVPR4API_AmountInCompanyCodeCurrency_2" },
                { label: "Inv IGST Amount", property: "YY1_YY1_IN_NEWVPR4API_AmountInCompanyCodeCurrency_3" },
                { label: "Total Inv Amount", property: "YY1_YY1_IN_NEWVPR4API_InvoiceGrossAmount" },
                { label: "Business Place", property: "YY1_YY1_IN_NEWVPR4API_BusinessPlace" },
                { label: "Is Subsequent Debit OR Credit", property: "YY1_YY1_IN_NEWVPR4API_IsSubsequentDebitCredit" },
                { label: "PO Status", property: "POStatus" }
            ];

            var oSettings = {
                workbook: {
                    columns: aColumns
                },
                dataSource: aExportData,
                fileName: "Posted_GRN_Invoice_Data.xlsx"
            };
             sap.ui.require([
                "sap/ui/export/Spreadsheet"
            ], function (Spreadsheet) {
                var oSpreadsheet = new Spreadsheet(oSettings);
                oSpreadsheet.build().then(function () {
                        MessageToast.show("Excel downloaded successfully");
                        that.getOwnerComponent().getModel("ui").setProperty("/showConfirm", true);
                    })
                    .finally(function () {
                        oSpreadsheet.destroy();
                    });
            });
        },
        // onExecute: function () {
            
        //     var that = this;
        //     var aFilters = [];

        //     var CompanyCode = this.byId("CompanyCode_input");

        //     if (CompanyCode.getTokens().length === 0) {
        //         MessageToast.show("Please Enter Company Code");
        //         return;
        //     }

        //     this._addMultiInputORFilter("CompanyCode", "CompanyCode_input", aFilters);
        //     this._addMultiInputORFilter("Plant", "plant_input", aFilters);
        //     this._addMultiInputORFilter("Supplier", "vendor_input", aFilters);
        //     this._addMultiInputORFilter("Material", "Material_input", aFilters);
        //     this._addMultiInputORFilter("PurchaseOrder", "PurchaseOrder_input", aFilters);

        //     var oDateFrom = this.byId("creation_date_from").getValue();
        //     var oDateTo = this.byId("creation_date_to").getValue();

        //     if (oDateFrom && oDateTo && oDateFrom > oDateTo) {
        //         MessageToast.show("From Date cannot be greater than To Date");
        //         return;
        //     }

        //     if (oDateFrom && oDateTo) {
        //         aFilters.push(new Filter({ path: "PostingDate", operator: FilterOperator.BT, value1: oDateFrom, value2: oDateTo}));
        //     } else if (oDateFrom) {
        //         aFilters.push(new Filter("PostingDate", FilterOperator.GE, oDateFrom));
        //     } else if (oDateTo) {
        //         aFilters.push(new Filter("PostingDate", FilterOperator.LE, oDateTo));
        //     }

        //     this.getView().setBusy(true);

        //     this.getView().getModel("mainService").read("/YY1_NewExtVPRAPI", {
        //         filters: aFilters,
        //         success: function (oData) {
                    
        //             if (!oData.results || oData.results.length === 0) {
        //                 that.getView().setBusy(false);
        //                 MessageToast.show("No data found");
        //                 return;
        //             }

        //             var aMainData = oData.results;

        //             // var aRefDocs = aMainData
        //             //     .filter(o => o.GoodsMovementType === "102")
        //             //     .map(o => o.ReversedMaterialDocument);

        //             var aRefDocs = aMainData.filter(o => o.GoodsMovementType === "102")
        //                 .map(o => {
        //                     return {
        //                         doc: String(o.ReversedMaterialDocument),
        //                         item: String(o.PurchaseOrderItem)
        //                     };
        //                 });

        //             aMainData = aMainData.filter(o => o.GoodsMovementType !== "102");

        //             // aMainData = aMainData.filter(o => {
        //             //     var doc = String(o.MaterialDocument);
        //             //     return !aRefDocs.includes(doc) && !doc.startsWith("4");
        //             // });

        //             aMainData = aMainData.filter(o => {
        //                 var doc = String(o.MaterialDocument);
        //                 var item = String(o.PurchaseOrderItem);
        //                 var isReversed = aRefDocs.some(ref =>
        //                     ref.doc === doc && ref.item === item
        //                 );
        //                 return !isReversed && !doc.startsWith("4");
        //             });

        //             var aWithRef = [];
        //             var aWithoutRef = [];

        //             aMainData.forEach(function (o) {
        //                 if (o.MaterialDocument && 
        //                     o.MaterialDocumentItem &&
        //                     o.MaterialDocument !== "" && 
        //                     o.MaterialDocumentItem !== "0000") {
        //                     aWithRef.push(o);
        //                 } else {
        //                     aWithoutRef.push(o);
        //                 }
        //             });

        //             var oUnique = {};

        //             aWithRef = aWithRef.filter(function (o) {

        //                 var sKey =
        //                     o.MaterialDocument + "|" +
        //                     o.MaterialDocumentItem + "|" +
        //                     o.PurchaseOrder + "|" +
        //                     o.PurchaseOrderItem;

        //                 if (oUnique[sKey]) {
        //                     return false;
        //                 }
        //                 oUnique[sKey] = true;
        //                 return true;
        //             });

        //             var aSecondFilters = [];

        //             aWithRef.forEach(function (o) {
        //                 aSecondFilters.push(new Filter({
        //                     filters: [
        //                         new Filter("ReferenceDocument_1", FilterOperator.EQ, o.MaterialDocument),
        //                         new Filter("ReferenceDocumentItem_1", FilterOperator.EQ, o.MaterialDocumentItem),
        //                         new Filter("PurchasingDocument", FilterOperator.EQ, o.PurchaseOrder),
        //                         new Filter("PurchasingDocumentItem", FilterOperator.EQ, o.PurchaseOrderItem)
        //                     ],
        //                     and: true
        //                 }));
        //             });

        //             var oSecondModel = that.getView().getModel("YY1_YY1_IN_NEWVPR4API_CDS");

        //             if (aSecondFilters.length === 0) {
        //                 that._processFinalData(aMainData, []);
        //                 return;
        //             }

        //             var iBatchSize = 500;
        //             var aChunks = [];
                    
        //             for (
        //                 var i = 0;
        //                 i < aSecondFilters.length;
        //                 i += iBatchSize
        //             ) {
        //                 aChunks.push(
        //                     aSecondFilters.slice(i, i + iBatchSize)
        //                 );
        //             }

        //             var aAllResults = [];
        //             var iCompleted = 0;

        //             function processBatch(iIndex) {
        //                 if (iIndex >= aChunks.length) {
        //                     that._processFinalData( aMainData, aAllResults);
        //                     return;
        //                 }

        //                 var oBatchFilter = new Filter({ filters: aChunks[iIndex], and: false});

        //                 oSecondModel.read("/YY1_YY1_IN_NEWVPR4API", {
        //                 filters: [oBatchFilter],
        //                 success: function (oPOData) {
        //                     if (
        //                         oPOData.results &&
        //                         oPOData.results.length > 0
        //                     ) {
        //                         aAllResults = aAllResults.concat(
        //                         oPOData.results
        //                         );
        //                     }
        //                     iCompleted++;
        //                         processBatch(iIndex + 1);
        //                     },
        //                     error: function () {
        //                     iCompleted++;
        //                         processBatch(iIndex + 1);
        //                     }
        //                 });
        //             }
        //             processBatch(0);
        //         },
        //         error: function () {
        //             that.getView().setBusy(false);
        //             MessageToast.show("Error fetching main data");
        //         }
        //     });
        // }
    });
});